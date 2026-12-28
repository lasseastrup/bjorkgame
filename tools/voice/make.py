"""Turns src/content/lines.js into spoken Danish.

    python tools/voice/make.py [--only mos_1,mos_2] [--who muffin] [--raw DIR] [--takes 3] [--dry]

Every line is spoken by a machine, listened to by a local Whisper model that must hear the same
words, treated so that it fits the creature (a giant, a robot, a chirpy fur ball), and written to
public/audio/voice/<id>.mp3 with word timings and a mouth curve in manifest.json. Unchanged lines
are kept. The first cast speaks with ElevenLabs (eleven_v3). No key is stored here: the request
needs an `xi-api-key` that comes from the environment (ELEVENLABS_API_KEY) or is added by the
network proxy. The monster catchers and their monsters (those with a `vox` entry) speak with
VoxCPM2, which is free and runs on this computer: see vox.py.
"""
import argparse, base64, concurrent.futures as cf, difflib, hashlib, json, os, re, ssl, subprocess, sys, threading, time, urllib.error, urllib.request
import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "public/audio/voice")
SR = 44100
FX_VERSION = 3

# voice, pitch in semitones, formant follows pitch by this share, tempo, loudness (dBFS rms), effect
CAST = {
    # The child: no voice of a real child, but a grown-up one with a smaller throat. It should not be clear whether it is a boy or a girl.
    "hero": dict(id="MF3mGyEYCl7XYWbV9V6O", semi=2.4, tempo=1.04, tag="[cheerful child]", stab=0.45, form=1),
    "mormor": dict(id="pFZP5JQG7iQjIQuC4Bku", semi=0.0, tempo=0.97, tag="[warm Danish grandmother]", stab=0.5),
    "muffin": dict(id="zrHiDhphv9ZnVXBqCLjz", semi=4.2, tempo=0.96, tag="[cute little creature]", stab=0.4, form=1),
    "mos": dict(id="2EiwWnXFnvU5JabPnv8n", semi=-1.5, tempo=0.95, tag="[big gentle creature]", stab=0.45, form=1),
    "sol": dict(id="FGY2WhTYpPnrIDTdsKH5", semi=3.6, tempo=1.08, tag="[hyperactive cub]", stab=0.35, form=1),
    "boble": dict(id="XB0fDUnXU5powFXDhCwa", semi=1.8, tempo=0.92, tag="[dreamy floating creature]", stab=0.45, form=1, fx="bubble"),
    "prut": dict(id="JBFqnCBsd6RMkjVDRZzb", semi=0.8, tempo=1.0, tag="[polite old-fashioned gentleman]", stab=0.45, form=1),
    "fnug": dict(id="g5CIjZEefAph4nQFvHAz", semi=-1.8, tempo=0.96, tag="[huge shy creature]", stab=0.5, form=1, gain=2),
    "horn": dict(id="nPczCjzI2devNBz1zQrb", semi=-1.6, tempo=0.96, tag="[big gentle beast]", stab=0.45, form=1, fx="big"),
    "graa": dict(id="onwK4e9ZLuTAKqWW03F9", semi=0.0, tempo=1.0, tag="[pompous stiff official]", stab=0.45),
    "snuser": dict(id="Xb7hH8MSUJpSbSDYk0k2", semi=0.0, tempo=0.98, tag="[monotone]", stab=1.0, fx="robot", lower=True),
    "holger": dict(id="pqHfZKP75CvOlQylNhV4", semi=-6.0, tempo=0.86, tag="[ancient sleepy giant, very slow]", stab=0.5, form=1, fx="giant", lower=True),
    "kaptajn": dict(id="D38z5RcWu1voky8WS1ja", semi=5.0, tempo=1.04, tag="[squawking parrot]", stab=0.3, form=1, fx="parrot"),
    "nisse": dict(id="ThT5KcBeYPX3keUQqHPh", semi=6.0, tempo=1.0, tag="[tiny giggling elf]", stab=0.35, form=1),
    # The monster catchers. `vox`: the clip in cast/ whose voice it is. No child has lent its voice: the model made every one of them up
    "karla": dict(vox="karla", semi=0.0, tempo=1.0),
    "selma": dict(vox="selma", semi=0.0, tempo=1.0),
    "viggo": dict(vox="viggo", semi=2.2, tempo=0.98, form=1),
    "ib": dict(vox="ib", semi=0.4, tempo=1.0, form=1),
    "bo": dict(vox="ib", semi=-1.1, tempo=0.97, form=1),
    "noor": dict(vox="noor", semi=1.0, tempo=0.97, form=1),
    "fie": dict(vox="fie", semi=0.0, tempo=1.0),
    "anton": dict(vox="anton", semi=4.0, tempo=0.98, form=1),
    "malle": dict(vox="malle", semi=0.0, tempo=1.0),
    "alle": dict(crowd=["karla", "selma", "viggo", "ib", "bo", "fie", "malle"], tempo=1.0),
    # And whom they find
    "nogen": dict(vox="nogen", semi=0.0, tempo=1.0),
    "bette": dict(vox="bette", semi=5.0, tempo=1.0, form=1),
    "viggo_stor": dict(vox="viggo", semi=-7.5, tempo=0.9, form=1, fx="giant"),  # Viggo, as big as a house
    "tik": dict(vox="tik", semi=0.0, tempo=0.95),
    "magne": dict(vox="magne", semi=-1.0, tempo=0.98, form=1, fx="big"),
    "hulda": dict(vox="hulda", semi=0.0, tempo=1.0),
    "ogsaa": dict(vox="ogsaa", semi=0.0, tempo=1.0),
    "tot": dict(vox="tot", semi=3.0, tempo=0.98, form=1),
    "skymor": dict(vox="skymor", semi=-1.0, tempo=0.92, form=1, fx="cloud"),
    "bum": dict(vox="bum", semi=-5.0, tempo=1.0, form=1, fx="big"),
    "gab": dict(vox="gab", semi=-3.0, tempo=0.92, form=1, fx="giant"),
}
LOUD = -20.0
# Lines that a whole crowd says together (id begins with): seconds from one word to the next, the first after a quarter
BEAT = {"tael_": 1.0, "hq_ha_2": 0.62, "ing_18": 0.42}
LEAD = 0.25

ctx = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE") or ("/root/.ccr/ca-bundle.crt" if os.path.exists("/root/.ccr/ca-bundle.crt") else None))


def lines(more=False):
    js = "import('%s').then(m=>console.log(JSON.stringify(m.LINES)))" % os.path.join(ROOT, "src/content/lines.js")
    if more:
        js = "import('%s').then(m=>console.log(JSON.stringify(Object.assign({},...Object.values(m.HUNT_LINES)))))" % os.path.join(ROOT, "src/content/huntlines.js")
    return json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)


def spoken(line):
    who, text = line[0], line[1]
    say = line[3] if len(line) > 3 else text
    if "vox" in CAST[who] and say.upper() == say:
        say = re.sub(r"(^|[.!?…]\s*)([a-zæøå])", lambda m: m.group(1) + m.group(2).upper(), say.lower())
    if CAST[who].get("lower") and say.upper() == say:
        say = re.sub(r"(^|[.!?…]\s*)([a-zæøå])", lambda m: m.group(1) + m.group(2).upper(), say.lower())
    return say


def prompt(line):
    c = CAST[line[0]]
    if "vox" in c:
        style = ", ".join(x for x in (c.get("tag", ""), re.sub(r"on a walkie-talkie,? ?|[\[\]]", "", line[2]) if len(line) > 2 else "") if x)
        return f"({style}){spoken(line)}" if style else spoken(line)
    return " ".join(x for x in (c["tag"], line[2] if len(line) > 2 else "", spoken(line)) if x)


def reference(who):
    return os.path.join(HERE, "cast", CAST[who]["vox"] + ".mp3")


def key(line):
    c = CAST[line[0]]
    if "crowd" in c:
        return hashlib.sha1(json.dumps([key([m, *line[1:]]) for m in c["crowd"]]).encode()).hexdigest()[:12]
    if "vox" in c:
        return hashlib.sha1((hashlib.sha1(open(reference(line[0]), "rb").read()).hexdigest() + prompt(line)).encode()).hexdigest()[:12]
    return hashlib.sha1(json.dumps([c["id"], c["stab"], prompt(line)], ensure_ascii=False).encode()).hexdigest()[:12]


def speak(line, seed):
    c = CAST[line[0]]
    body = {"text": prompt(line), "model_id": "eleven_v3", "language_code": "da", "seed": seed, "voice_settings": {"stability": c["stab"], "similarity_boost": 0.75}}
    head = {"Content-Type": "application/json", "xi-api-key": os.environ.get("ELEVENLABS_API_KEY", "none")}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{c['id']}/with-timestamps?output_format=mp3_44100_128", data=json.dumps(body).encode(), headers=head)
    for n in range(6):
        try:
            d = json.loads(urllib.request.urlopen(req, context=ctx, timeout=120).read())
            return base64.b64decode(d["audio_base64"]), d.get("alignment") or d.get("normalized_alignment")
        except urllib.error.HTTPError as e:
            msg = e.read()[:300]
            if e.code in (429, 500, 502, 503) and n < 5:
                time.sleep(2 + 3 * n)
                continue
            raise RuntimeError(f"{e.code} {msg}")
        except (urllib.error.URLError, TimeoutError) as e:
            if n == 5:
                raise
            time.sleep(2 + 3 * n)


def pcm(data, extra=()):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", "-", *extra, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], input=data, capture_output=True)
    return np.frombuffer(p.stdout, np.float32).copy()


def ff(x, chain):
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", chain, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], input=x.astype(np.float32).tobytes(), capture_output=True)
    if p.returncode:
        raise RuntimeError(p.stderr.decode()[-300:])
    return np.frombuffer(p.stdout, np.float32).copy()


def radio(x):
    """Over a walkie-talkie: thin, a little crushed, and a click with a breath of noise at both ends. Returns audio and how much later it begins."""
    rnd = np.random.default_rng(7)
    a, b = int(0.13 * SR), int(0.2 * SR)
    y = np.concatenate([np.zeros(a), x / (np.abs(x).max() + 1e-6), np.zeros(b)])
    hiss = rnd.standard_normal(len(y)) * 0.012
    hiss[: a - int(0.02 * SR)] *= 9
    hiss[-b + int(0.05 * SR) :] *= 11 * np.linspace(1, 0.3, b - int(0.05 * SR))
    for at in (int(0.004 * SR), len(y) - b + int(0.045 * SR)):
        hiss[at : at + 60] += np.sin(np.arange(60) * 0.9) * np.linspace(0.8, 0, 60)
    y = signal.sosfilt(signal.butter(3, [420, 3300], "bandpass", fs=SR, output="sos"), np.tanh(y * 2.6) * 0.6 + hiss)
    return np.tanh(y * 1.7) * 0.6, a / SR


def letters(say, words, dur):
    """When every letter of a text is heard, from the words Whisper found: what it misheard lies between what it got right."""
    heard, when = "", []
    for w, a, b in words:
        w = re.sub(r"[^a-zæøåéü0-9]", "", w.lower())
        w = NUM.get(w, w)  # it writes "2" when somebody says "to"
        for k, c in enumerate(w):
            heard += c
            when.append((a + (b - a) * k / len(w), a + (b - a) * (k + 1) / len(w)))
    at = [k for k, c in enumerate(say) if c.isalnum()]
    mine = "".join(say[k].lower() for k in at)
    T = [None] * len(at)
    for m in difflib.SequenceMatcher(None, mine, heard, autojunk=False).get_matching_blocks():
        for k in range(m.size):
            T[m.a + k] = when[m.b + k]
    if not at or sum(t is not None for t in T) < 0.5 * len(at):
        return None
    k = 0
    while k < len(T):
        if T[k] is not None:
            k += 1
            continue
        e = k
        while e < len(T) and T[e] is None:
            e += 1
        n = e - k
        lo = T[k - 1][1] if k else max(0, T[e][0] - 0.07 * n)
        hi = T[e][0] if e < len(T) else min(dur, lo + 0.07 * n)
        for q in range(n):
            T[k + q] = (lo + (hi - lo) * q / n, lo + (hi - lo) * (q + 1) / n)
        k = e
    st, en, last, by = [], [], 0.0, dict(zip(at, T))
    for k in range(len(say)):
        t = by.get(k) or (last, last)
        st.append(round(t[0], 3))
        en.append(round(max(t), 3))
        last = max(t)
    return {"characters": list(say), "character_start_times_seconds": st, "character_end_times_seconds": en}


def words_of(text):
    """Tokens that carry sound, in the way the game splits them."""
    return [w for w in text.split() if re.search(r"[\wæøåÆØÅ]", w)]


def word_times(prompt_text, say, al):
    """Start and end of every word from the character timings, skipping [directions]."""
    chars, st, en = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    full = "".join(chars)
    keep, depth = [], 0
    for i, c in enumerate(full[: len(st)]):
        if c == "[":
            depth += 1
        if depth == 0:
            keep.append(i)
        if c == "]":
            depth = max(0, depth - 1)
    out, cur = [], None
    for i in keep:
        c = full[i]
        if c.isspace():
            if cur:
                out.append(cur)
            cur = None
        elif cur:
            cur[0] += c
            cur[2] = en[i]
        else:
            cur = [c, st[i], en[i]]
    if cur:
        out.append(cur)
    out = [w for w in out if re.search(r"[\wæøåÆØÅ]", w[0])]
    return out if len(out) == len(words_of(say)) else None


def rms_db(x):
    f = int(0.05 * SR)
    e = np.array([np.sqrt(np.mean(x[i : i + f] ** 2) + 1e-12) for i in range(0, max(1, len(x) - f), f)])
    g = e[e > max(1e-4, e.max() * 0.12)]
    return 20 * np.log10(np.sqrt(np.mean(g**2)) if len(g) else 1e-4)


def treat(x, who):
    """Gives the voice its body. Returns audio; time is scaled by 1 / tempo."""
    c = CAST[who]
    ratio = 2 ** (c["semi"] / 12)
    if c["semi"] or c["tempo"] != 1:
        # Shifted formants make a small or a large throat; preserved ones only another pitch.
        x = ff(x, f"rubberband=pitch={ratio:.5f}:tempo={c['tempo']:.4f}:formant={'shifted' if c.get('form') else 'preserved'}:transients=smooth:pitchq=quality")
    fx = c.get("fx")
    n = np.arange(len(x)) / SR
    if fx == "robot":
        # Channel vocoder on a flat buzz, mixed with a little of the clean voice so it stays clear.
        f0 = 146.83
        car = signal.sawtooth(2 * np.pi * f0 * n) * 0.6 + signal.sawtooth(2 * np.pi * f0 * 1.498 * n) * 0.3 + np.random.default_rng(1).standard_normal(len(n)) * 0.12
        edges = np.geomspace(110, 9500, 25)
        y = np.zeros(len(x))
        lp = signal.butter(2, 38, fs=SR, output="sos")
        for a, b in zip(edges[:-1], edges[1:]):
            s = signal.butter(2, [a, b], "bandpass", fs=SR, output="sos")
            env = np.maximum(signal.sosfilt(lp, np.abs(signal.sosfilt(s, x))), 0)
            y += signal.sosfilt(s, car) * env * (b / 900) ** 0.28
        y *= np.sqrt(np.mean(x**2)) / (np.sqrt(np.mean(y**2)) + 1e-9)
        hp = signal.butter(2, [260, 6800], "bandpass", fs=SR, output="sos")
        x = signal.sosfilt(hp, 0.8 * y + 0.34 * x)
        x = np.tanh(x * 1.8) / 1.5
    elif fx == "giant":
        x = np.concatenate([x, np.zeros(int(0.9 * SR))])
        low = signal.sosfilt(signal.butter(2, 180, fs=SR, output="sos"), x)
        n = np.arange(len(x)) / SR
        growl = low * (1 + 0.5 * signal.sawtooth(2 * np.pi * 27 * n))
        x = x + 0.8 * low + 0.35 * growl
        x = signal.sosfilt(signal.butter(1, 5200, fs=SR, output="sos"), x)
        wet = np.zeros(len(x))
        for d, g in ((0.043, 0.34), (0.071, 0.28), (0.113, 0.22), (0.171, 0.17), (0.263, 0.13), (0.391, 0.08)):
            k = int(d * SR)
            wet[k:] += x[:-k] * g
        x = x + signal.sosfilt(signal.butter(1, 2200, fs=SR, output="sos"), wet)
    elif fx == "big":
        low = signal.sosfilt(signal.butter(2, 230, fs=SR, output="sos"), x)
        x = x + 0.45 * low
    elif fx == "cloud":
        # Soft and from everywhere: three of her drift slowly apart, and the sky answers.
        x = np.concatenate([x, np.zeros(int(1.1 * SR))])
        n = np.arange(len(x)) / SR
        wide = sum(np.interp(np.clip(n - (d + 0.0016 * np.sin(2 * np.pi * r * n + d * 300)), 0, None), n, x) for d, r in ((0.011, 0.31), (0.019, 0.23), (0.027, 0.17)))
        wet = np.zeros(len(x))
        for d, g in ((0.061, 0.3), (0.097, 0.27), (0.149, 0.23), (0.227, 0.19), (0.331, 0.15), (0.467, 0.11), (0.631, 0.07)):
            wet[int(d * SR) :] += (x + 0.5 * wide)[: -int(d * SR)] * g
        x = 0.8 * x + 0.24 * wide + signal.sosfilt(signal.butter(1, 2600, fs=SR, output="sos"), wet)
        x = signal.sosfilt(signal.butter(1, 7000, fs=SR, output="sos"), x)
    elif fx == "bubble":
        d = 0.0035 + 0.0022 * np.sin(2 * np.pi * 2.1 * n) + 0.0009 * np.sin(2 * np.pi * 5.3 * n)
        wob = np.interp(np.clip(n - d, 0, None), n, x)
        x = 0.72 * x + 0.5 * wob
    elif fx == "parrot":
        x = np.tanh(x * (3.2 + 1.2 * np.sin(2 * np.pi * 41 * n)) / max(1e-3, np.abs(x).max())) * 0.5
        x = signal.sosfilt(signal.butter(2, 420, "highpass", fs=SR, output="sos"), x)
    x = signal.sosfilt(signal.butter(2, 45 if fx == "giant" else 70, "highpass", fs=SR, output="sos"), x)
    return x


def trim(x):
    f = int(0.01 * SR)
    e = np.array([np.sqrt(np.mean(x[i : i + f] ** 2) + 1e-12) for i in range(0, max(1, len(x) - f), f)])
    on = np.where(e > max(0.0016, e.max() * 0.018))[0]
    if not len(on):
        return x, 0
    a = max(0, on[0] * f - int(0.05 * SR))
    b = min(len(x), on[-1] * f + int(0.16 * SR))
    y = x[a:b].copy()
    k = min(len(y) // 3, int(0.012 * SR))
    y[:k] *= np.linspace(0, 1, k)
    k = min(len(y) // 3, int(0.06 * SR))
    y[-k:] *= np.linspace(1, 0, k)
    return y, a / SR


def shouts(x, say):
    """When every word is shouted by itself with silence around it, the ear needs no Whisper: loud, quiet, loud, quiet. None if it does not add up."""
    n = len(words_of(say))
    if len(re.findall(r"[!?.…]", say)) != n:
        return None
    f = int(0.01 * SR)
    e = np.array([np.sqrt(np.mean(x[i : i + f] ** 2) + 1e-12) for i in range(0, max(1, len(x) - f), f)])
    e = np.convolve(e, np.ones(3) / 3, "same")
    for floor in (0.05, 0.08, 0.12, 0.17, 0.23):
        on, runs = np.where(e > e.max() * floor)[0], []
        for k in on:
            if runs and k - runs[-1][1] < 6:
                runs[-1][1] = int(k)
            else:
                runs.append([int(k), int(k)])
        runs = [r for r in runs if r[1] - r[0] >= 8]  # a click or a breath is no word
        if len(runs) == n:
            return [[a * 0.01, b * 0.01 + 0.02] for a, b in runs]
    return None


def on_beat(x, words, step, free=False):
    """free: the last word may ring for as long as it likes. Cuts between the words and lays them down on a strict beat, so that any number of voices can count together."""
    k = int(0.012 * SR)
    env = np.sqrt(np.convolve(x**2, np.ones(k) / k, "same"))
    cuts = [0]
    for (a0, a1), (b0, b1) in zip(words[:-1], words[1:]):
        lo, hi = int((a0 + 0.5 * (a1 - a0)) * SR), int((b0 + 0.3 * (b1 - b0)) * SR)
        cuts.append(lo + int(np.argmin(env[lo : max(hi, lo + 1)])))
    cuts.append(len(x))
    out, times, room = np.zeros(int((LEAD + step * len(words) + (1.6 if free else 0.6)) * SR)), [], int(step * SR)
    for i, (a, b) in enumerate(zip(cuts[:-1], cuts[1:])):
        e = env[a:b]
        if len(e) < 0.04 * SR:
            return None, None  # two words at once: whoever says it so cannot be laid on a beat
        on = int(np.argmax(e > e.max() * 0.35))  # here the ear hears it begin, whatever hisses before
        a0 = a + max(0, on - int(0.2 * SR))
        last = free and i == len(words) - 1
        p = x[a0 : b if last else min(b, a0 + room + int(0.1 * SR))].copy()
        for side, n in ((0, int(0.006 * SR)), (1, int(0.05 * SR))):
            n = min(n, len(p) // 3)
            if side:
                p[-n:] *= np.linspace(1, 0, n)
            else:
                p[:n] *= np.linspace(0, 1, n)
        at = int((LEAD + i * step) * SR) - (a + on - a0)
        q = p[max(0, -at) :]
        out[max(0, at) : max(0, at) + len(q)] += q[: len(out) - max(0, at)]
        loud = np.where(e > e.max() * 0.06)[0]
        times.append([round(LEAD + i * step - 0.04, 2), round(LEAD + i * step + min(9 if last else step - 0.08, (loud[-1] - on) / SR), 2)])
    end = int((times[-1][1] + 0.2) * SR)
    return out[:end], times


def level(x, extra=0):
    x = x * 10 ** ((LOUD + extra - rms_db(x)) / 20)
    # Soft peak limiter.
    k = 0.89
    over = np.abs(x) > k * 0.7
    y = x.copy()
    y[over] = np.sign(x[over]) * (k * 0.7 + k * 0.3 * np.tanh((np.abs(x[over]) - k * 0.7) / (k * 0.3)))
    return y


def mouth(x, rate=20):
    """How open the mouth is, 0..9, twenty times a second, as a string of digits."""
    b = signal.sosfilt(signal.butter(2, [220, 3400], "bandpass", fs=SR, output="sos"), x)
    n = int(np.ceil(len(x) / SR * rate))
    e = np.array([np.sqrt(np.mean(b[int(i * SR / rate) : int((i + 1) * SR / rate)] ** 2) + 1e-12) for i in range(n)])
    top = np.percentile(e, 94) + 1e-9
    v = np.clip((e / top) ** 0.7, 0, 1)
    v[e < top * 0.08] = 0
    return "".join(str(int(round(q * 9))) for q in v)


model = None


def hear(clips, words=False):
    """Transcribes many short clips at once: a listening window costs the same however full it is. words: also when each word is heard."""
    global model
    os.environ["HF_HUB_DISABLE_XET"] = "1"
    from faster_whisper import WhisperModel

    if model is None:
        model = WhisperModel("deepdml/faster-whisper-large-v3-turbo-ct2", device="cpu", compute_type="int8", cpu_threads=2)
    gap = np.zeros(int(16000 * 1.1), np.float32)
    parts, spans, t = [gap[:4800]], [], 0.3
    for x in clips:
        y = signal.resample_poly(x, 160, 441).astype(np.float32)
        y = y * (0.09 / (np.sqrt(np.mean(y**2)) + 1e-6))
        spans.append((t - 0.45, t + len(y) / 16000 + 0.45))
        parts += [y, gap]
        t += len(y) / 16000 + 1.1
    seg, _ = model.transcribe(np.concatenate(parts), language="da", beam_size=2, condition_on_previous_text=False, word_timestamps=True)
    out, found = [""] * len(clips), [[] for _ in clips]
    for s in seg:
        for w in s.words or []:
            m = (w.start + w.end) / 2
            i = min(range(len(spans)), key=lambda k: 0 if spans[k][0] <= m <= spans[k][1] else min(abs(m - spans[k][0]), abs(m - spans[k][1])))
            out[i] += w.word
            found[i].append((w.word, max(0, w.start - spans[i][0] - 0.45), max(0, w.end - spans[i][0] - 0.45)))
    out = [o.strip() for o in out]
    return (out, found) if words else out


NUM = {"1962": "nittenhundredetoogtres", "1": "en", "2": "to", "3": "tre", "4": "fire", "5": "fem", "6": "seks", "7": "syv", "8": "otte", "9": "ni", "10": "ti", "24": "fireogtyve", "100": "hundrede", "1000": "tusind", "11": "elleve"}


def beat(i):
    return next((s for k, s in BEAT.items() if i.startswith(k)), 0)


def norm(s):
    s = s.lower()
    s = re.sub(r"\d+", lambda m: NUM.get(m.group(), m.group()), s)
    return re.sub(r"\s+", " ", re.sub(r"[^a-zæøå ]", " ", s)).strip()


def score(say, heard):
    a, b = norm(say), norm(heard)
    if not a:
        return 1.0
    return max(difflib.SequenceMatcher(None, a, b).ratio(), difflib.SequenceMatcher(None, a.replace(" ", ""), b.replace(" ", "")).ratio())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--who", default="")
    ap.add_argument("--raw", default=os.path.join(HERE, "raw"))
    ap.add_argument("--takes", type=int, default=3)
    ap.add_argument("--jobs", type=int, default=3)
    ap.add_argument("--need", type=float, default=0, help="how well Whisper must understand a line, 0..1 (default: 0.86, short lines 0.55)")
    ap.add_argument("--dry", action="store_true")
    ap.add_argument("--fetch", action="store_true", help="only collect the first take of every line")
    ap.add_argument("--more", action="store_true", help="with --fetch: the lines of hunts that are not in the game yet")
    ap.add_argument("--again", action="store_true", help="treat again even if nothing changed")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(a.raw, exist_ok=True)
    mf = os.path.join(OUT, "manifest.json")
    man = json.load(open(mf)) if os.path.exists(mf) else {}
    L = lines()
    if a.more:
        a.fetch = True
        L = {i: l for i, l in lines(True).items() if i not in L}
    todo, choir = [], {}
    for i, l in L.items():
        if a.only and i not in a.only.split(","):
            continue
        if a.who and l[0] not in a.who.split(","):
            continue
        k = f"{key(l)}.{FX_VERSION}.{hashlib.sha1(json.dumps(CAST[l[0]], sort_keys=True).encode()).hexdigest()[:6]}"
        if not a.again and man.get(i, {}).get("key") == k and os.path.exists(os.path.join(OUT, man[i]["file"])):
            continue
        if "crowd" in CAST[l[0]]:  # everybody says it alone first, and then the voices are laid on top of each other
            who = CAST[l[0]]["crowd"]
            choir[i] = dict(line=l, key=k, parts={}, left=len(who))
            todo += [(f"{i}~{m}", [m, *l[1:]], k) for m in who]
        else:
            todo.append((i, l, k))
    for i in [i for i in man if i not in L and not a.more]:
        f = os.path.join(OUT, man.pop(i)["file"])
        if os.path.exists(f):
            os.remove(f)
    paid = [l for _, l, _ in todo if "vox" not in CAST[l[0]]]
    print(len(todo), "lines,", sum(len(prompt(l)) for l in paid), "characters to pay for", flush=True)
    if a.dry:
        return
    def stem(i, l, take):
        return os.path.join(a.raw, f"{i}.{key(l)}.{take}")

    def get(i, l, take):
        raw = stem(i, l, take)
        if not os.path.exists(raw + ".json"):
            data, al = speak(l, 11 + take * 97)
            open(raw + ".mp3", "wb").write(data)
            json.dump({"al": al}, open(raw + ".json", "w"), ensure_ascii=False)

    def vox(jobs):
        """All of them in one go, because it takes a while to wake that model. Who has mumbled twice speaks without playing a part."""
        new = [(stem(*j), j[1], j[2]) for j in jobs if not os.path.exists(stem(*j) + ".json")]
        if not new:
            return
        f = os.path.join(a.raw, f"jobs.{os.getpid()}.json")
        json.dump([{"text": spoken(l), "style": (re.match(r"\((.*?)\)|", prompt(l)).group(1) or "") if take < 2 else "", "ref": reference(l[0]), "seed": 11 + take * 97, "out": raw + ".mp3"} for raw, l, take in new], open(f, "w"), ensure_ascii=False)
        subprocess.run([os.environ.get("VOX_PYTHON", sys.executable), os.path.join(HERE, "vox.py"), f], check=True)
        os.remove(f)
        for raw, _, _ in new:
            json.dump({"al": None, "vox": True}, open(raw + ".json", "w"))

    def fetch(jobs):
        vox([j for j in jobs if "vox" in CAST[j[1][0]]])
        jobs = [j for j in jobs if "vox" not in CAST[j[1][0]]]
        with cf.ThreadPoolExecutor(a.jobs) as ex:
            for f in cf.as_completed([ex.submit(get, *j) for j in jobs]):
                if f.exception():
                    print("!! FAILED", repr(f.exception())[:300], flush=True)

    def judge(jobs):
        """Listens to every take that has not been heard yet, about 25 seconds at a time."""
        batch, secs = [], 0

        def flush():
            for (raw, meta, x, say), h, w in zip(batch, *hear([x for _, _, x, _ in batch], words=True)):
                meta["heard"] = h
                if meta.get("vox"):  # that model does not tell when it says what
                    meta["al"] = letters(say, w, len(x) / SR)
                json.dump(meta, open(raw + ".json", "w"), ensure_ascii=False)

        for i, l, take in jobs:
            raw = stem(i, l, take)
            if not os.path.exists(raw + ".json"):
                continue
            meta = json.load(open(raw + ".json"))
            if "heard" in meta:
                continue
            x = pcm(open(raw + ".mp3", "rb").read())
            if batch and secs + len(x) / SR + 1.1 > 27:
                flush()
                batch, secs = [], 0
            batch.append((raw, meta, x, spoken(l)))
            secs += len(x) / SR + 1.1
        if batch:
            flush()

    def rate(i, l, take):
        raw = stem(i, l, take)
        if not os.path.exists(raw + ".json"):
            return None
        meta = json.load(open(raw + ".json"))
        say = spoken(l)
        x = pcm(open(raw + ".mp3", "rb").read())
        s = score(say, meta.get("heard", ""))
        w = word_times(None, say, meta["al"]) if meta.get("al") else None
        secs = len(x) / SR
        # A line far longer than its text usually holds a sound nobody asked for.
        slow = secs > 1.8 + 0.17 * len(say) + 1.2 * say.count("…") and not beat(i)
        return s - (0.12 if slow else 0) - (0.1 if w is None else 0), s, x, w, meta.get("heard", ""), take, secs

    if a.fetch:
        return fetch([(i, l, 0) for i, l, _ in todo])
    save = threading.Lock()

    def write(i, l, k, best, need):
        say = spoken(l)
        q, s, x, w, heard, take, secs = best
        flag = "   " if q >= need else "!! "
        print(f"{flag}{i:12s} {s:.2f} take {take} {secs:5.2f}s {'words' if w else 'GUESS'} | {say} | {heard}", flush=True)
        if "~" in i:
            i, who = i.split("~")
            c = choir[i]
            c["parts"][who] = (x, w)
            if len(c["parts"]) == c["left"]:
                crowd(i, c)
            return
        tempo = CAST[l[0]]["tempo"]
        y = treat(x, l[0])
        y, cut = trim(y)
        tok, step = words_of(say), beat(i)
        if step and w:
            y, times = on_beat(y, [[max(0, t0 / tempo - cut), t1 / tempo - cut] for _, t0, t1 in w], step)
        if len(l) > 2 and "walkie-talkie" in l[2]:
            y, late = radio(y)
            cut -= late
        y = level(y, CAST[l[0]].get("gain", 0))
        dur = len(y) / SR
        if step and w:
            pass
        elif w:
            times = [[round(max(0, t0 / tempo - cut), 2), round(min(dur, max(0, t1 / tempo - cut)), 2)] for _, t0, t1 in w]
        else:
            # Share the time by length of word.
            tot = sum(len(t) + 1 for t in tok) or 1
            p, times = 0, []
            for t in tok:
                times.append([round(0.05 + (dur - 0.2) * p / tot, 2), round(0.05 + (dur - 0.2) * (p + len(t)) / tot, 2)])
                p += len(t) + 1
        store(i, y, times, k, s)

    def crowd(i, c):
        """One text from many mouths, word upon word."""
        say, step = spoken(c["line"]), beat(i) or 0.5
        n, mix, times = len(words_of(say)), np.zeros(1), None
        for q, (who, (x, w)) in enumerate(c["parts"].items()):
            tempo = CAST[who]["tempo"]
            y, cut = trim(treat(x, who))
            y = level(y)
            t = [[0, len(y) / SR]] if n == 1 else shouts(y, say) or (w and [[max(0, t0 / tempo - cut), t1 / tempo - cut] for _, t0, t1 in w])
            y, mine = on_beat(y, t, step, free=True) if t else (None, None)
            if y is None:
                print(f"!! {i}: {who} is left out, no word times", flush=True)
                continue
            y = np.concatenate([np.zeros(int((q * 11 % 29) / 1000 * SR)), y]) * (1 - 0.06 * (q % 4))  # never quite at the same time
            if len(y) > len(mix):
                mix = np.concatenate([mix, np.zeros(len(y) - len(mix))])
            mix[: len(y)] += y
            times = mine if times is None else [[a0, max(a1, b1)] for (a0, a1), (_, b1) in zip(times, mine)]
        # A room full of children, and not a choir in a studio
        for d, g in ((0.019, 0.16), (0.037, 0.12), (0.061, 0.08)):
            mix[int(d * SR) :] += mix[: -int(d * SR)] * g
        store(i, level(mix, 1), times, c["key"], 1.0)

    def store(i, y, times, k, s):
        dur = len(y) / SR
        f = f"{i}.mp3"
        p = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "72k", os.path.join(OUT, f)], input=y.astype(np.float32).tobytes(), capture_output=True)
        if p.returncode:
            raise RuntimeError(p.stderr.decode()[-300:])
        with save:
            man[i] = {"file": f, "duration": round(dur, 3), "words": times, "env": mouth(y), "key": k, "match": round(s, 2)}
            json.dump(dict(sorted(man.items())), open(mf, "w"), ensure_ascii=False, separators=(",", ":"))

    open_, best = list(todo), {}
    for take in range(a.takes):
        fetch([(i, l, take) for i, l, _ in open_])
        judge([(i, l, take) for i, l, _ in open_])
        left = []
        for i, l, k in open_:
            r = rate(i, l, take)
            if r and (i not in best or r[0] > best[i][0]):
                best[i] = r
            need = a.need or (0.86 if len(norm(spoken(l))) > 14 else 0.55)
            if i in best and (best[i][0] >= need or take == a.takes - 1):
                write(i, l, k, best.pop(i), need)
            else:
                left.append((i, l, k))
        open_ = left
        print("take", take, "leaves", len(open_), flush=True)
        if not open_:
            break
    print("done", len(man), "of", len(L), flush=True)


if __name__ == "__main__":
    main()
