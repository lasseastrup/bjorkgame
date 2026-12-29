"""A mixing table: puts the game's own sound files in their place in time, left and right, and in a room; keeps the music down while
somebody speaks; and ends with a master that is as loud as other films on the web and never too loud."""
import functools, hashlib, json, os, subprocess, warnings
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt
from edit import ROOT, WORK

SR = 48000
FILES = ROOT + '/public/audio/'
MANIFEST = {kind: json.load(open(f'{FILES}{kind}/manifest.json')) for kind in ('sfx', 'voice')}
# the rooms of src/core/audio.js: seconds, how it dies away, how dull it is; and how much of a sound goes into it
ROOMS = dict(outside=(0.9, 3.2, 0.5, 0.1), shop=(0.55, 4, 0.6, 0.16), cellar=(2.4, 2.4, 0.35, 0.42), grey=(3.0, 2.4, 0.3, 0.3), high=(1.2, 3, 0.5, 0.05))
SPEAKER = -15.5                                                          # dB: how loud a voice is while it speaks

db = lambda x: 10 ** (x / 20)
level = lambda x: 20 * np.log10(np.maximum(x, 1e-6))


@functools.lru_cache(None)
def samples(path):
    """A sound file as numbers. They are kept, so the second mix is quick."""
    kept = f'{WORK}/pcm/{hashlib.sha1(path.encode()).hexdigest()[:16]}_{int(os.path.getmtime(path))}.npy'
    if os.path.exists(kept):
        return np.load(kept)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
    os.makedirs(f'{WORK}/pcm', exist_ok=True)
    np.save(kept, x)
    return x


def sample(kind, name):
    return samples(f"{FILES}{kind}/{MANIFEST[kind][name]['file']}")


def at_speed(x, rate):
    if abs(rate - 1) < 0.004:
        return x
    t = np.arange(int(len(x) / rate)) * rate
    i = np.minimum(t.astype(int), len(x) - 2)
    f = (t - i)[:, None].astype(np.float32)
    return x[i] * (1 - f) + x[i + 1] * f


def panned(x, p):
    """The way a browser does it with two channels: a sound to the right lets go of the left side."""
    if abs(p) < 0.01:
        return x
    a = (p + 1 if p <= 0 else p) * np.pi / 2
    left, right = x[:, 0], x[:, 1]
    if p <= 0:
        return np.stack([left + right * np.cos(a), right * np.sin(a)], 1)
    return np.stack([left * np.cos(a), right + left * np.sin(a)], 1)


def faded(x, a, b):
    n, m = min(len(x), int(a * SR)), min(len(x), int(b * SR))
    x = x.copy()
    if n:
        x[:n] *= np.linspace(0, 1, n)[:, None]
    if m:
        x[-m:] *= np.linspace(1, 0, m)[:, None]
    return x


def smooth_power(x, seconds):
    """How strong it is from moment to moment."""
    return np.maximum(uniform_filter1d((x.astype(np.float64) ** 2).mean(1), int(seconds * SR)), 0)


def spoken_level(x):
    """dB, of the parts where somebody does speak."""
    y = sosfilt(butter(2, 90, 'high', fs=SR, output='sos'), x.mean(1))
    f = uniform_filter1d(y * y, int(0.05 * SR))
    return 10 * np.log10(f[f > f.max() * 0.03].mean() + 1e-12)


class Table:
    def __init__(self, seconds):
        self.n = int(seconds * SR)
        self.bus = {k: np.zeros((self.n + SR, 2), np.float32) for k in ('music', 'voice', 'sfx', 'amb', *('wet_' + r for r in ROOMS))}
        self.said = []                                                   # (from, to, line, where in the line it began)

    def put(self, bus, x, t):
        i, j = int(round(t * SR)), 0
        if i < 0:
            i, j = 0, -i
        n = min(len(x) - j, len(self.bus[bus]) - i)
        if n > 0:
            self.bus[bus][i:i + n] += x[j:j + n]

    def play(self, name, t, gain=1.0, pan=0.0, rate=1.0, room='outside', wet=1.0, skip=0.0, to=None, a=0.003, b=0.03, back=False):
        """One effect. `back`: backwards, and over at t. `skip`, `to`: only this part of it, in seconds."""
        x = at_speed(sample('sfx', name), rate)
        if back:
            x, t = x[::-1], t - len(x) / SR
        x = x[int(skip * SR):None if to is None else int(to * SR)]
        x = faded(panned(x, pan), a, b) * gain
        self.put('sfx', x, t)
        self.put('wet_' + room, x * wet * ROOMS[room][3], t)

    def loop(self, name, t0, t1, gain, rate=1.0, pan=0.0, a=0.05, b=0.05, bus='sfx'):
        """Something that goes on. `gain`: a number, or [(second, gain) …]"""
        n = int((t1 - t0) * SR)
        if n <= 0:
            return
        x, turn = at_speed(sample('sfx', name), rate), MANIFEST['sfx'][name].get('loop')
        body = x[int(0.25 / rate * SR):][:int(turn / rate * SR)] if turn else x[int(0.1 * SR):-int(0.1 * SR)]
        y = np.tile(body, (n // len(body) + 1, 1))[:n]
        if isinstance(gain, (list, tuple)):
            gain = np.interp(t0 + np.arange(n) / SR, *zip(*gain))[:, None].astype(np.float32)
        self.put(bus, faded(panned(y * gain, pan), a, b), t0)

    def say(self, name, t, skip=0.0, to=None, room='outside', gain=0.0, pan=0.0):
        """A line, or a part of it. Everybody is made equally loud; `gain` is in dB."""
        long = MANIFEST['voice'][name]['duration']
        to = min(to or long, long)
        x = sample('voice', name)[int(skip * SR):int(to * SR)]
        x = faded(panned(x, pan * 0.5), 0.012, 0.05) * db(SPEAKER - spoken_level(x) + gain)
        self.put('voice', x, t)
        self.put('wet_' + room, x * ROOMS[room][3] * {'cellar': 0.55, 'grey': 0.6}.get(room, 0.35), t)
        self.said.append((t, t + to - skip, name, skip))

    def music(self, path, t, gain=0.0, ride=((0, 0),)):
        """A finished piece of the score. `ride`: [(second of the film, dB) …], a hand on the fader."""
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            rate, x = wavfile.read(path)
        x = resample_poly(x.astype(np.float32), 160, 147, axis=0).astype(np.float32) if rate == 44100 else x.astype(np.float32)
        self.put('music', x * db(gain + np.interp(t + np.arange(len(x)) / SR, *zip(*ride)))[:, None].astype(np.float32), t)

    def even_voices(self, above=-21.0, ratio=2.5):
        """The loud words a little softer, so that the soft ones can be heard as well."""
        x = self.bus['voice']
        loud = level(np.sqrt(smooth_power(x, 0.012)))[::48]
        want, g, y = -np.maximum(0, loud - above) * (1 - 1 / ratio), np.empty(len(loud), np.float32), 0.0
        for i, w in enumerate(want):
            y += (w - y) * (0.18 if w < y else 0.009)
            g[i] = y
        out = x * db(np.interp(np.arange(len(x)) / 48, np.arange(len(g)), g))[:, None].astype(np.float32)
        spoken = loud > -45
        mean = lambda z: 10 * np.log10((z[::48] ** 2).mean(1)[spoken].mean() + 1e-12)
        self.bus['voice'] = out * db(mean(x) - mean(out))

    def make_room(self, music, sfx=((0, 2.5),), amb=3.0):
        """While somebody speaks, everything else steps back by so many dB ([(second, dB) …]). It begins a moment before."""
        on = maximum_filter1d(np.abs(self.bus['voice']).max(1), int(0.12 * SR))[::48] > 0.02
        on = np.roll(np.convolve(on, np.ones(300))[:len(on)] > 0, -90)
        d, y = np.zeros(len(on)), 0.0
        for i, h in enumerate(on):
            y += ((1.0 if h else 0.0) - y) * (0.014 if h else 0.0045)
            d[i] = y
        t = np.arange(self.n + SR) / SR
        self.duck = np.interp(t * 1000, np.arange(len(d)), d)
        for bus, how in (('music', music), ('sfx', sfx), ('amb', ((0, amb),))):
            self.bus[bus] *= db(-np.interp(t, *zip(*how)) * self.duck)[:, None].astype(np.float32)

    def stems(self):
        """The five parts of the sound, each by itself."""
        wet = np.zeros_like(self.bus['sfx'])
        for r, (seconds, decay, dull, _) in ROOMS.items():
            x = self.bus['wet_' + r]
            if np.abs(x).max() == 0:
                continue
            n, noise = int(seconds * SR), np.random.default_rng(len(r))
            k = np.arange(n) / n
            a = 1 - dull * 0.7
            for c in (0, 1):
                i = lfilter([a], [1, a - 1], noise.uniform(-1, 1, n) * (1 - k) ** decay)
                i[:200] *= np.linspace(0, 1, 200)
                wet[:, c] += fftconvolve(x[:, c], i / np.sqrt((i ** 2).sum()))[:len(wet)].astype(np.float32)
        return dict(music=self.bus['music'], voice=self.bus['voice'], sfx=self.bus['sfx'], amb=self.bus['amb'] * 0.8, wet=wet)


def limited(x, ceiling=-1.6):
    """Nothing gets above the ceiling, not even between two samples. → the sound, and what the limiter did (1 = nothing)"""
    peak = np.max([np.abs(resample_poly(x[:, c], 4, 1))[:len(x) * 4].reshape(-1, 4).max(1) for c in (0, 1)], 0)
    need = np.minimum(1, db(ceiling) / np.maximum(peak, 1e-9))
    reach = int(0.004 * SR)
    need = minimum_filter1d(need, 2 * reach + 1)
    g, y, back = np.empty(len(need[::16]), np.float32), 1.0, np.exp(-16 / (0.09 * SR))
    for i, q in enumerate(need[::16]):
        y = q if q < y else q + (y - q) * back
        g[i] = y
    g = np.minimum(uniform_filter1d(np.interp(np.arange(len(x)), np.arange(len(g)) * 16, g), reach), 1)
    return (x * g[:, None]).astype(np.float32), g


def measured(x):
    """What a loudness meter says: LUFS, true peak, loudness range."""
    path = f'{WORK}/measure.wav'
    wavfile.write(path, SR, x.astype(np.float32))
    said = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary')[1]
    os.remove(path)
    return tuple(float(said.split(k)[1].split()[0]) for k in ('I:', 'Peak:', 'LRA:'))


def master(stems, goal=-14.0):
    x = sosfilt(butter(2, 28, 'high', fs=SR, output='sos'), sum(stems.values()), axis=0).astype(np.float32)
    before = measured(x)[0]
    y, g = limited(x * db(goal - before))
    y, g = limited(y * db(np.clip(goal - measured(y)[0], -2, 1)))
    loud, peak, span = measured(y)
    print(f'{before:.1f} → {loud:.1f} LUFS, true peak {peak:.1f} dBTP, range {span:.1f} LU, the limiter took at most {-level(g.min()):.1f} dB, more than 1 dB for {(g < db(-1)).mean() * 100:.1f} % of the time')
    return y
