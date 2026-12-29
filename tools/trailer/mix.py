"""The sound of the film: the game's own effects at the moments the game made them, the voices, the score, and what a cutting room adds.
python mix.py [from picture] [to picture]  → sound.wav (48 kHz, 32 bit) and stems"""
import json, os, subprocess, sys, functools
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt, resample_poly
from scipy.ndimage import maximum_filter1d, uniform_filter1d
import edit, logs
from edit import at, CUTS, AT, END, ROOT, WORK
S, R, SR = WORK + '/', ROOT + '/public/audio/', 48000
db = lambda x: 10 ** (x / 20)
MAN = {k: json.load(open(R + k + '/manifest.json')) for k in ('sfx', 'voice')}
N = int(END / 30 * SR) + SR
bus = {k: np.zeros((N, 2), np.float32) for k in ('music', 'voice', 'sfx', 'amb', 'wet_outside', 'wet_shop', 'wet_cellar', 'wet_grey', 'wet_high')}

@functools.lru_cache(None)
def load(path):
    c = S + 'pcm/' + path.replace('/', '_') + '.npy'
    if os.path.exists(c): return np.load(c)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    os.makedirs(S + 'pcm', exist_ok=True); x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); np.save(c, x); return x
def sample(kind, id): return load(f"{R}{kind}/{MAN[kind][id]['file']}")
def speed(x, rate):
    if abs(rate - 1) < 0.004: return x
    n = int(len(x) / rate); t = np.arange(n) * rate; i = np.minimum(t.astype(int), len(x) - 2); f = (t - i)[:, None].astype(np.float32)
    return x[i] * (1 - f) + x[i + 1] * f
def pan(x, p):
    """The way the browser does it for two channels: a sound to the right lets go of the left side."""
    if abs(p) < 0.01: return x
    a = (p + 1 if p <= 0 else p) * np.pi / 2; l, r = x[:, 0], x[:, 1]; o = np.empty_like(x)
    if p <= 0: o[:, 0] = l + r * np.cos(a); o[:, 1] = r * np.sin(a)
    else: o[:, 0] = l * np.cos(a); o[:, 1] = r + l * np.sin(a)
    return o
def fade(x, a=0.004, b=0.03):
    n, m = min(len(x), int(a * SR)), min(len(x), int(b * SR)); x = x.copy()
    if n: x[:n] *= np.linspace(0, 1, n)[:, None]
    if m: x[-m:] *= np.linspace(1, 0, m)[:, None]
    return x
def put(b, x, t):
    i = int(round(t * SR)); j = 0
    if i < 0: j, i = -i, 0
    n = min(len(x) - j, N - i)
    if n > 0: bus[b][i:i + n] += x[j:j + n]
ROOM = dict(outside=0.1, shop=0.16, cellar=0.42, grey=0.3, high=0.05)
def play(id, t, g=1.0, p=0.0, rate=1.0, room='outside', wet=1.0, frm=0.0, to=None, kind='sfx', a=0.003, b=0.03, on=None, back=False):
    x = speed(sample(kind, id), rate)
    if back: x = x[::-1]; t -= len(x) / SR
    if frm or to: x = x[int(frm * SR):None if to is None else int(to * SR)]
    x = fade(pan(x, p), a, b) * g
    put(on or kind, x, t)
    if wet: put('wet_' + room, x * wet * (ROOM[room] if kind == 'sfx' else ROOM[room] * 0.35), t)
def loop(id, t0, t1, g, room='outside', rate=1.0, a=0.05, b=0.05, on='sfx', p=0.0, skip=0.0):
    """g: a number, or [(seconds of the film, gain), …]"""
    x = speed(sample('sfx', id), rate); m = MAN['sfx'][id]; n = int((t1 - t0) * SR)
    if n <= 0: return
    if m.get('loop'): L = int(m['loop'] / rate * SR); s = int(0.25 / rate * SR); body = x[s:s + L]
    else: body = x[int(0.1 * SR):int(-0.1 * SR)]
    k = int(skip * SR) % len(body); y = np.tile(body, (n // len(body) + 2, 1))[k:k + n]
    if isinstance(g, (list, tuple)): y = y * np.interp(t0 + np.arange(n) / SR, [q[0] for q in g], [q[1] for q in g])[:, None].astype(np.float32)
    else: y = y * g
    put(on, fade(pan(y, p), a, b), t0)

T = lambda f: f / 30
# ---- 1. what the game itself played ----------------------------------------------------------------------------------------------
OUT = {'a1', 'a3', 'a4a', 'a4b', 'a4c', 'a5', 'b6', 'c8'}                 # these have their own sound below
SHOP = {'c1': 'shop', 'c2': 'shop', 'c3': 'shop', 'c4': 'shop', 'c5': 'shop', 'c6': 'shop', 'm2b': 'shop', 'm7': 'shop', 'm4': 'shop', 'm5b': 'shop', 'm6': 'shop', 'a6a': 'cellar', 'a6b': 'cellar', 'c9': 'grey', 'c8': 'high', 'e2a': 'high', 'e2b': 'high', 'e2c': 'high', 'e2d': 'high'}
GAIN = {'d2': 0.8, 'e3b': 0.75, 'e3a': 0.8, 'b2': 1.0, 'f': 1.0}           # whole shots
LOUD = {'giant_rise': 0.75, 'sneeze_up_1': 0.8, 'sneeze_up_2': 0.8, 'sneeze_up_3': 0.8, 'horn_roar': 0.75, 'bell': 0.6, 'paint_splash_3': 0.9, 'time_stop': 0.9}
VOICE = {}                                                              # corrections for single lines, dB
def loudness(x):
    k = butter(2, 90, 'high', fs=SR, output='sos'); y = sosfilt(k, x.mean(1)); f = uniform_filter1d(y * y, int(0.05 * SR)); v = f[f > f.max() * 0.03]
    return 10 * np.log10(v.mean() + 1e-12)
def say(id, t, frm=0.0, to=None, room='outside', g=0.0, p=0.0):
    x = sample('voice', id); d = MAN['voice'][id]['duration']; to = min(to or d, d); part = x[int(frm * SR):int(to * SR)]
    k = db(-15.5 - loudness(part) + g + VOICE.get(id, 0)); y = fade(pan(part, p * 0.5), 0.012, 0.05) * k
    put('voice', y, t); put('wet_' + room, y * ROOM[room] * {'cellar': 0.55, 'grey': 0.6}.get(room, 0.35), t); SAID.append((t, t + (to - frm), id)); FROM[f'{t:.2f}'] = frm
SAID, FROM = [], {}
for c, e, t, n in logs.used():
    name, t0, k = c['name'], T(c['a']), e['k']; room = SHOP.get(name, 'outside')
    if k == 'voice':
        if name in ('a1', 'a3', 'a4a', 'a4b', 'a4c', 'a5', 'a6a', 'a6b', 'b0p', 'b0a', 'b0b') or t < -0.2 or t > n: continue
        end = t0 + t + (e['to'] - e['from']) if 'to' in e else None
        say(e['id'], t0 + t, e.get('from', 0), e.get('to'), room, p=e.get('pan', 0))
    elif k == 'sfx' and name not in OUT:
        g = e['g'] * GAIN.get(name, 1) * LOUD.get(e['id'], 1)
        if g < 0.045 or t > n - 0.02 or e['id'].startswith('snore') and name != 'f': continue
        d = MAN['sfx'][e['id']]['duration'] / e['rate']
        if t < 0:
            if t + d < 0.15 or t < -0.5: continue
            play(e['id'], t0, g, e['pan'], e['rate'], room, frm=-t, a=0.02)
        else: play(e['id'], t0 + t, g, e['pan'], e['rate'], room)
    elif k == 'loop' and name not in OUT and not e['id'].startswith('amb'):
        q = [(t0 + a[0] - e['t'] + t, a[1]) for a in e['auto']]
        if not q or max(v for _, v in q) < 0.03: continue
        a, b = max(t0, t0 + t), min(t0 + n, t0 + t + (e.get('t1', 1e9) - e['t']))
        loop(e['id'], a, b, q, room, e['rate'])
# ---- 2. the story-teller ---------------------------------------------------------------------------------------------------------------
say('pro_1', T(16)); say('pro_3', T(151)); say('pro_4', T(326), 0, 2.42, g=1.0); say('pro_5', T(414)); say('cel_11', T(590), 0, 2.3, 'cellar'); say('cel_11', T(657), 2.45, 4.38, 'cellar'); say('hill_2', T(728))
# ---- 3. what the cutting room adds: (picture of the film, sound, gain, pan, speed) --------------------------------------------------------
X = lambda f, id, g=0.5, p=0.0, rate=1.0, **o: play(id, T(f), g, p, rate, **o)
loop('amb_beach', 0, T(166), [(0, 0), (1.0, 0.5), (T(150), 0.5), (T(166), 0)], on='amb'); loop('glide_loop', 0, T(162), [(0, 0), (0.8, 0.28), (T(162), 0.22)], on='amb'); X(8, 'stardust_3', 0.35); X(70, 'cloth_flap', 0.3, -0.3); X(96, 'cloth_flap', 0.25, 0.3, 0.9)
loop('amb_hill', T(162), T(326), [(T(162), 0), (T(170), 0.35), (T(326), 0.35)], on='amb'); X(170, 'grey_squeak_1', 0.4); X(278, 'plip_2', 0.35, rate=1.3); X(312, 'cloth_flap', 0.7, rate=1.1); X(314, 'leaves_1', 0.25)
loop('drone_loop', T(322), T(434), [(T(322), 0), (T(326), 0.9), (T(428), 1.0), (T(434), 0)], rate=1.08); loop('drone_loop', T(322), T(434), 0.5, rate=0.84, p=-0.6); loop('drone_loop', T(322), T(434), 0.5, rate=1.27, p=0.6)
loop('vacuum_loop', T(324), T(432), [(T(324), 0.25), (T(358), 0.45), (T(431), 0.9)]); loop('drone_suck_loop', T(356), T(432), [(T(356), 0), (T(364), 0.8), (T(432), 1.0)]); X(362, 'sketch_wipe', 0.9, -0.3, 1.1); X(400, 'sketch_wipe', 1.0, 0.2, 0.9); X(432, 'color_wave', 0.55, back=True, a=0.6); X(330, 'drone_alert', 0.35, 0.4); X(432, 'grey_slurp', 0.9)
loop('amb_high', T(432), T(600), [(T(432), 0), (T(446), 0.55), (T(560), 0.5), (T(600), 0)], on='amb')
loop('glow_loop', T(594), T(702), [(T(594), 0), (T(606), 0.35), (T(690), 0.35), (T(702), 0)], 'cellar'); X(598, 'stardust_2', 0.45, room='cellar'); X(632, 'stardust_5', 0.4, room='cellar'); X(658, 'brush_full', 0.75, room='cellar'); X(668, 'ui_star', 0.45, room='cellar')
X(722, 'heartbeat', 0.55, wet=0.4); X(750, 'heartbeat', 0.8, rate=0.95, wet=0.4); X(744, 'brush_swing_2', 0.75, 0.2, 0.42); X(782, 'color_wave', 0.7, back=True, a=1.2, rate=1.5); X(782, 'stardust_1', 0.4, back=True, a=0.4)
X(782, 'color_wave', 1.0, rate=0.95); X(782, 'paint_splash_1', 0.95, -0.4); X(784, 'paint_splash_4', 0.9, 0.4, 0.8); X(788, 'paint_splash_2', 0.7, -0.2, 0.9); X(795, 'paint_splash_3', 0.6, 0.5); X(782, 'firework_burst_1', 0.5, rate=0.8); X(782, 'bum_kaempe', 0.6)
for k in range(6): X(786 + 9 * k, f'stardust_{k + 1}', 0.4, (-1) ** k * 0.4)
loop('amb_beach', T(850), T(904), [(T(850), 0), (T(890), 0.4), (T(904), 0)], on='amb')
X(910, 'heart_pop', 0.5); X(925, 'bounce_1', 0.45); X(975, 'bubble_wobble', 0.6)
# the concert: the last six notes of the verse, exactly on the beat, and then the great one
NOTE = ['prut_a', 'prut_fs', 'prut_d', 'prut_e', 'prut_fs', 'prut_e']
for k, s in enumerate(NOTE): X(1292 + 10 * k - 0.6, s, 1.05, (-0.25, 0.2)[k % 2], b=0.05)
X(1352, 'prut_giant', 1.15); [X(1352, s, 0.5, p) for s, p in (('prut_d', -0.3), ('prut_fs', 0.3), ('prut_a', 0))]; X(1353, 'firework_burst_2', 0.22, rate=1.3)
loop('amb_bog', T(1292), T(1505), [(T(1292), 0.2), (T(1400), 0.45), (T(1505), 0.4)], on='amb'); X(1420, 'frog_1', 0.35, 0.5); X(1496, 'frog_2', 0.6, -0.4)
for k, f in enumerate((1535, 1544, 1553, 1562)): X(f, f'step_wood_{k + 1}', 0.65, room='shop', rate=0.92)
X(1567, 'cloth_flap', 0.3, room='shop'); X(1612, 'grey_squeak_2', 0.4, room='shop'); X(1779, 'bubble_pop_1', 0.6, room='shop', rate=0.8); X(1817, 'squish_1', 0.45, room='shop', rate=1.5); X(1826, 'rug', 0.6, room='shop', rate=1.2); X(1844, 'rug', 0.75, room='shop')
loop('drone_loop', T(1865), T(2104), [(T(1865), 0.3), (T(1890), 0.6), (T(2030), 0.55), (T(2044), 0.95), (T(2104), 0.7)], rate=1.1); X(2030, 'drone_alert', 0.8); X(2052, 'drone_alert', 0.5, 0.3)
loop('drone_loop', T(2105), T(2165), 0.85, 'high', 0.92); loop('glide_loop', T(2105), T(2165), 0.7, 'high'); X(2108, 'machine_horn', 0.45, -0.4, room='high', wet=2.0); X(2118, 'muffin_chirp_3', 0.55, 0.3, room='high')
loop('amb_grey', T(2165), T(2270), 0.6, on='amb'); loop('factory_loop', T(2165), T(2270), 0.16, on='amb'); X(2239, 'bounce_2', 0.55, room='grey', rate=1.2); X(2246, 'grey_pop', 0.9, room='grey'); X(2256, 'muffin_chirp_2', 0.6, room='grey')
X(2315, 'klap_1', 0.8, -0.3); X(2316, 'klap_2', 0.8, 0.3); X(2317, 'klap_3', 0.7); X(2315, 'firework_burst_3', 0.25, rate=1.4)
X(2438, 'nogen_burp', 0.7, 0.2); [X(2690 + 15 * k, ('clock_tock', 'clock_tick')[k % 2], 1.5, wet=2.5) for k in range(1, 4)]; X(2502, 'bum_kaempe', 0.7); X(2502, 'giant_step', 0.6)
for k, f in enumerate((2636, 2645, 2654)): X(f, f'echo_pop_{k + 1}', 0.8, (-0.4, 0, 0.4)[k])
X(2752, 'skypuf', 0.6); [X(2752 + 5 * k, f'plip_{k + 1}', 0.5, (-1) ** k * 0.5) for k in range(4)]; X(2756, 'color_wave', 0.5, rate=1.35, to=2.0, b=0.6)
for k in range(4): X(2810 + 15 * k, f'bum_{k % 3 + 1}', 0.6, (-0.3, 0.3)[k % 2])
X(2941, 'gaab_2', 0.6); loop('cricket_loop', T(2905), T(2992), [(T(2905), 0), (T(2925), 0.3), (T(2992), 0)], on='amb')
loop('amb_dark', T(2992), T(3262), [(T(2992), 0), (T(3006), 0.75), (T(3190), 0.6), (T(3262), 0.3)], on='amb'); X(3020, 'bum_kaempe', 0.55, rate=0.7); X(2994, 'heartbeat', 0.5, rate=0.85)
loop('glide_loop', T(3300), T(3640), [(T(3300), 0), (T(3340), 0.5), (T(3630), 0.5), (T(3640), 0)], 'high', on='amb')
X(3632, 'horn_roar', 0.4, rate=1.1, to=1.0, b=0.5)
X(3995, 'firework_burst_2', 0.55); X(3995, 'color_wave', 0.45); X(4001, 'firework_burst_1', 0.4, -0.5, 1.1); X(4010, 'firework_burst_3', 0.35, 0.5); X(3978, 'firework_up', 0.4, -0.3); X(4029, 'stardust_6', 0.4); X(4057, 'stardust_4', 0.3)
loop('cricket_loop', T(4112), T(4344), [(T(4112), 0), (T(4124), 0.35), (T(4330), 0.35), (T(4344), 0)], on='amb'); X(4300, 'owl', 0.25, 0.5)
# every name is painted, every word lands, and a form is filled in
for c in json.load(open(S + 'ov/cards.json')):
    if c['kind'] == 'label' and c['name'] != 'Også': X(c['a'], f"brush_swing_{c['a'] % 3 + 1}", 0.42, -0.35, 1.05)
    if c['kind'] == 'caption': [X(c['a'] + w + 2, f'stamp_{k % 2 + 1}', 0.42, rate=1.0 + 0.05 * k) for k, w in enumerate(c['words'])]
    if c['kind'] == 'form':
        X(c['a'], 'ui_page_1', 0.6, -0.3, room='shop')
        for _, s, f in c['rows']: [X(c['a'] + f + 1.6 * i, f'grey_hammer_{i % 2 + 1}', 0.28, -0.25, 1.25, room='shop') for i, ch in enumerate(s) if ch != ' ']
        X(c['a'] + c['rows'][1][2] + 7, 'grey_stamp_1', 0.8, -0.25, room='shop')
    if c['kind'] == 'logo': [X(c['a'] + d + 1, f'stamp_{k % 2 + 1}', 0.5) for k, d in enumerate((0, 4, 8))]
# ---- 4. the score ----------------------------------------------------------------------------------------------------------------------
MG = {'trailer_a': 1.5, 'trailer_b': 0.0, 'trailer_c': -1.0, 'trailer_d': -1.0, 'trailer_e': 0.5, 'trailer_f': 1.0}
RIDE = {'trailer_a': [(0, 0), (T(320), 0), (T(324), -6), (T(398), -6), (T(430), -3), (T(434), 4), (T(590), 3), (T(640), 1), (T(782), 1)], 'trailer_b': [(T(782), 0), (T(900), 0), (T(912), 2), (T(1200), 2), (T(1210), 4), (T(1290), 4), (T(1300), 1)],
        'trailer_c': [(T(1505), 0), (T(1860), 0), (T(1870), 3), (T(2028), 3), (T(2031), 0)], 'trailer_e': [(T(2975), 5), (T(3095), 3), (T(3262), 4), (T(3330), 3), (T(3575), 2), (T(3815), 1.5), (T(3995), 1.5)]}
import scipy.io.wavfile as wf
for id, f, pre in edit.MUSIC:
    import warnings; warnings.simplefilter('ignore'); sr, x = wf.read(f'{S}mcache/mix/{id}.wav'); x = resample_poly(x.astype(np.float32), 160, 147, axis=0).astype(np.float32); t = T(f) - pre; n = len(x)
    if id in RIDE: x = x * db(np.interp(t + np.arange(n) / SR, [q[0] for q in RIDE[id]], [q[1] for q in RIDE[id]]))[:, None].astype(np.float32)
    put('music', x * db(MG[id]), t)
def even(x, thr=-21.0, ratio=2.5):
    k = np.sqrt(np.maximum(uniform_filter1d((x.astype(np.float64) ** 2).mean(1), int(0.012 * SR)), 0))[::48]; l = 20 * np.log10(np.maximum(k, 1e-6)); want = -np.maximum(0, l - thr) * (1 - 1 / ratio); g = np.empty(len(want), np.float32); y = 0.0
    for i, w in enumerate(want): y += (w - y) * (0.18 if w < y else 0.009); g[i] = y
    act = l > -45; G = np.interp(np.arange(len(x)) / 48, np.arange(len(g)), g); o = x * db(G)[:, None].astype(np.float32); m = lambda z: 10 * np.log10((z[::48] ** 2).mean(1)[act[:len(z[::48])]].mean() + 1e-12)
    return o * db(m(x) - m(o))
bus['voice'] = even(bus['voice'])
# ---- 5. the music makes room for whoever speaks -----------------------------------------------------------------------------------------------
v = np.abs(bus['voice']).max(1); e = maximum_filter1d(v, int(0.12 * SR))[::48]; on = (e > 0.02).astype(np.float32)
w = np.ones(int(0.30 * 1000)); hold = np.convolve(on, w)[:len(on)] > 0
d = np.zeros(len(on)); y = 0.0
for i, h in enumerate(np.roll(hold, -90)): y += ((1.0 if h else 0.0) - y) * (0.014 if h else 0.0045); d[i] = y
duck = np.repeat(d, 48)[:N]; duck = np.pad(duck, (0, max(0, N - len(duck))), 'edge')
DEEP = [(0, 6), (T(324), 6), (T(326), 9), (T(430), 9), (T(434), 5), (T(780), 5), (T(790), 6.5), (T(1500), 6.5), (T(1510), 7), (T(2990), 7), (T(3000), 6), (T(3330), 8), (T(4100), 7), (T(4110), 4)]
deep = np.interp(np.arange(N) / SR, [q[0] for q in DEEP], [q[1] for q in DEEP]); bus['music'] *= db(-deep * duck)[:, None].astype(np.float32)
low = np.interp(np.arange(N) / SR, [0, T(322), T(326), T(396), T(402), T(500)], [2.5, 2.5, 11, 11, 2.5, 2.5]); bus['sfx'] *= db(-low * duck)[:, None].astype(np.float32); bus['amb'] *= db(-3 * duck)[:, None].astype(np.float32)
# ---- 6. rooms ---------------------------------------------------------------------------------------------------------------------------------------
def room(kind):
    L, decay, damp = dict(outside=(0.9, 3.2, 0.5), shop=(0.55, 4, 0.6), cellar=(2.4, 2.4, 0.35), grey=(3.0, 2.4, 0.3), high=(1.2, 3, 0.5))[kind]; n = int(L * SR); g = np.random.default_rng(hash(kind) % 1000 if False else len(kind)); o = np.zeros((n, 2), np.float32)
    from scipy.signal import lfilter
    for ch in (0, 1):
        k = np.arange(n) / n; a = 1 - damp * (0.4 + 0.6 * k.mean()); o[:, ch] = lfilter([a], [1, a - 1], g.uniform(-1, 1, n) * (1 - k) ** decay)
    o[:200] *= np.linspace(0, 1, 200)[:, None]; return o / np.sqrt((o ** 2).sum(0).mean())
wet = np.zeros((N, 2), np.float32)
for k in ROOM:
    x = bus['wet_' + k]
    if np.abs(x).max() > 0: i = room(k); wet += np.stack([fftconvolve(x[:, c], i[:, c])[:N] for c in (0, 1)], 1).astype(np.float32)
# ---- 7. together, as loud as a film for the web, with a ceiling -----------------------------------------------------------------------------------------
def tone(x):
    s = butter(2, 28, 'high', fs=SR, output='sos'); return sosfilt(s, x, axis=0).astype(np.float32)
stems = dict(music=bus['music'], voice=bus['voice'], sfx=bus['sfx'], amb=bus['amb'] * 0.8, wet=wet)
mix = tone(sum(stems.values()))
def limit(x, ceil=db(-1.6)):
    from scipy.signal import resample_poly as rp
    pk = np.zeros(len(x), np.float32)
    for c in (0, 1): u = np.abs(rp(x[:, c], 4, 1)); pk = np.maximum(pk, u[:len(x) * 4].reshape(-1, 4).max(1))
    g = np.minimum(1, ceil / np.maximum(pk, 1e-9)); L = int(0.004 * SR); from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(g, 2 * L + 1); out = np.empty_like(g); y = 1.0; r = np.exp(-1 / (0.09 * SR)); m = g[::16]
    o = np.empty(len(m), np.float32); rr = np.exp(-16 / (0.09 * SR))
    for i, q in enumerate(m): y = q if q < y else q + (y - q) * rr; o[i] = y
    s = np.interp(np.arange(len(g)), np.arange(len(o)) * 16, o); s = np.minimum(uniform_filter1d(s, L), 1); return x * np.minimum(s, g * 1.0 + 1e-6 + (s < g) * 1)[:, None], s
def lufs(x):
    p = S + 'tmp_l.wav'; wf.write(p, SR, x.astype(np.float32)); r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    g = lambda k: float(r.split('Summary')[1].split(k)[1].split()[0]); return g('I:'), g('Peak:'), g('LRA:')
i0 = lufs(mix)[0]; GOAL = -14.0; x = mix * db(GOAL - i0); y, s = limit(x)
i1, pk, lra = lufs(y); y = y * db(np.clip(GOAL - i1, -2, 1.0)); y, s = limit(y); i1, pk, lra = lufs(y)
wf.write(S + 'sound.wav', SR, y[:int(END / 30 * SR)].astype(np.float32))
print(f'mix {i0:.1f} → {i1:.1f} LUFS, true peak {pk:.1f} dBTP, range {lra:.1f} LU, limiter at most {20 * np.log10(s.min()):.1f} dB, below -1 dB for {(s < db(-1)).mean() * 100:.1f} % of the time')
rms = lambda x: np.sqrt(np.maximum(uniform_filter1d((x ** 2).mean(1), 1600), 0))[::1600].astype(np.float32)
sp = butter(4, (400, 4500), 'band', fs=SR, output='sos')
np.save(S + 'stems.npy', {**{k: rms(v) for k, v in stems.items()}, **{'s_' + k: rms(sosfilt(sp, v, axis=0)) for k, v in stems.items()}, 'duck': duck[::1600].astype(np.float32), 'mix': rms(y)}, allow_pickle=True)
json.dump(FROM, open(S + 'cuts.json', 'w')); json.dump([(round(a, 2), round(b, 2), i) for a, b, i in sorted(SAID)], open(S + 'said.json', 'w'))
