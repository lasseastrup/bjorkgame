"""Somebody who has never heard the lines listens to the finished sound: a speech recogniser (pip install faster-whisper) writes down
what it understands of every line, next to what was said. It is no better at Danish than a tourist, and hopeless at short shouts,
so what counts is whether it does worse here than with the bare voice (--bare).

python tools/trailer/hear.py [--bare] [--only pro_1,mos_1] [--model small]"""
import difflib, json, re, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
from scipy.io import wavfile
from scipy.signal import resample_poly
from edit import ROOT, WORK
from sound import MANIFEST, SR, sample

opt = lambda name, other=None: sys.argv[sys.argv.index(name) + 1] if name in sys.argv else other
LINES = 'const o = {}; for (const v of Object.values(await import(process.argv[1]))) for (const [k, q] of Object.entries(v ?? {})) if (typeof q?.[1] === "string") o[k] = q[1]; console.log(JSON.stringify(o));'
text = json.loads(subprocess.run(['node', '--input-type=module', '-e', LINES, ROOT + '/src/content/lines.js'], capture_output=True, text=True, check=True).stdout)
model = WhisperModel(opt('--model', 'small'), device='cpu', compute_type='int8')
mono = lambda x: resample_poly(x.mean(1), 1, 3).astype(np.float32)          # 48 → 16 kHz
film = mono(wavfile.read(WORK + '/sound.wav')[1])
words = lambda s: re.sub(r'[^a-zæøåé0-9 ]', '', s.lower()).split()


def understood(heard, said):
    """How many of the words were caught, more or less."""
    heard = ''.join(words(heard))
    near = lambda w: any(difflib.SequenceMatcher(None, w, heard[k:k + len(w)]).ratio() > .74 for k in range(max(1, len(heard) - len(w) + 1)))
    return sum(near(w) for w in words(said)) / max(1, len(words(said)))


for a, b, name, skip in json.load(open(WORK + '/said.json')):
    if opt('--only') and name not in opt('--only').split(','):
        continue
    when, spoken = MANIFEST['voice'][name].get('words') or [], [w for w in text.get(name, '').split() if words(w)]
    said = ' '.join(w for w, (_, end) in zip(spoken, when) if skip < end < skip + b - a + 0.1) or text.get(name, '')
    x = mono(sample('voice', name)[int(skip * SR):int((skip + b - a) * SR)]) if '--bare' in sys.argv else film[max(0, int((a - .15) * 16000)):int((b + .3) * 16000)]
    heard = ' '.join(s.text.strip() for s in model.transcribe(np.pad(x, 3200), language='da', beam_size=4, condition_on_previous_text=False)[0])
    print(f'{a:6.1f} s  {name:9s} {understood(heard, said) * 100:4.0f} %   {heard[:80]}   ⟵ {said[:80]}', flush=True)
