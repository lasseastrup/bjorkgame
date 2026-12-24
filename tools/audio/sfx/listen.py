"""A second opinion from a neural ear (optional, only for development).

    EARS_DIR=/path/with/models python listen.py prut_1 'step_*' magic [--dir folder] [--say "a wet comic fart"]

Prints what an AudioSet tagger (AST) thinks each delivered MP3 is, and with --say how close CLAP finds it
to a description. --test compares every sound with what expect.py says it should be: the score of the best
acceptable label, its rank among 527 labels, and the rank of the right description among all descriptions. Models: Xenova/ast-finetuned-audioset-10-10-0.4593 and Xenova/clap-htsat-unfused (ONNX).
"""
import argparse
import fnmatch
import json
import os
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit.master import decode  # noqa: E402

EARS = Path(os.environ.get('EARS_DIR', HERE / 'ears'))
AST, CLAP = EARS / 'ast-finetuned-audioset-10-10-0.4593', EARS / 'clap-htsat-unfused'


def _session(path):
    """Opens path, or the smaller and faster *_int8.onnx beside it if somebody made one."""
    import onnxruntime as ort
    small = path.with_name(path.stem + '_int8.onnx')
    path = small if small.exists() else path
    o = ort.SessionOptions()
    o.intra_op_num_threads = 2
    o.enable_cpu_mem_arena = False
    return ort.InferenceSession(str(path), o, providers=['CPUExecutionProvider'])


@lru_cache(None)
def ast():
    names = json.loads((AST / 'config.json').read_text())['id2label']
    return _session(AST / 'onnx/model.onnx'), [names[str(i)] for i in range(len(names))]


def _mel_kaldi(bins=128, nfft=512, rate=16000, lo=20.0, hi=8000.0):
    mel = lambda f: 1127.0 * np.log(1 + np.asarray(f, float) / 700.0)
    m = np.linspace(mel(lo), mel(hi), bins + 2)
    f = mel(np.arange(nfft // 2) * rate / nfft)
    up = (f[None] - m[:-2, None]) / (m[1:-1] - m[:-2])[:, None]
    dn = (m[2:, None] - f[None]) / (m[2:] - m[1:-1])[:, None]
    return np.pad(np.maximum(0, np.minimum(up, dn)), ((0, 0), (0, 1)))


def fbank(x16):
    """Kaldi-style log mel energies, as AST was trained on."""
    n = 1 + (len(x16) - 400) // 160
    fr = np.stack([x16[i * 160:i * 160 + 400] for i in range(n)])
    fr = fr - fr.mean(1, keepdims=True)
    fr = np.concatenate([fr[:, :1] * 0.03, fr[:, 1:] - 0.97 * fr[:, :-1]], 1)
    p = np.abs(np.fft.rfft(fr * np.hanning(400), 512)) ** 2
    return np.log(np.maximum(p @ _mel_kaldi().T, 1.1920929e-07))


def mono16(x):
    x = x if x.ndim == 1 else x.mean(1)
    y = signal.resample_poly(x, 160, 441)
    return y if len(y) >= 1600 else np.pad(y, (0, 1600 - len(y)))


def tags(x, top=5):
    """x at 44.1 kHz -> [(label, probability), ...]"""
    net, names = ast()
    m = fbank(mono16(x))[:1024]
    m = np.pad(m, ((0, 1024 - len(m)), (0, 0)))
    m = (m + 4.2677393) / (4.5689974 * 2)
    out = net.run(None, {net.get_inputs()[0].name: m[None].astype(np.float32)})[0][0]
    p = 1 / (1 + np.exp(-out))
    return [(names[i], float(p[i])) for i in np.argsort(-p)[:top]]


@lru_cache(None)
def clap():
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(str(CLAP / 'tokenizer.json'))
    tok = tok.compile() if hasattr(tok, 'compile') else tok   # tokenizers 1.x
    return _session(CLAP / 'onnx/audio_model.onnx'), _session(CLAP / 'onnx/text_model_quantized.onnx'), tok


def _mel_slaney(bins=64, nfft=1024, rate=48000, lo=50.0, hi=14000.0):
    def mel(f):
        f = np.asarray(f, float)
        return np.where(f < 1000, 3 * f / 200, 15 + np.log(np.maximum(f, 1e-9) / 1000) * 27 / np.log(6.4))
    def inv(m):
        return np.where(m < 15, 200 * m / 3, 1000 * np.exp((m - 15) * np.log(6.4) / 27))
    h = inv(np.linspace(mel(lo), mel(hi), bins + 2))
    f = np.linspace(0, rate / 2, nfft // 2 + 1)
    up = (f[None] - h[:-2, None]) / (h[1:-1] - h[:-2])[:, None]
    dn = (h[2:, None] - f[None]) / (h[2:] - h[1:-1])[:, None]
    return np.maximum(0, np.minimum(up, dn)) * (2 / (h[2:] - h[:-2]))[:, None]


def hear(x):
    """CLAP embedding of a sound."""
    x = x if x.ndim == 1 else x.mean(1)
    y = signal.resample_poly(x, 160, 147)
    size = 480000
    if len(y) > size:
        y = y[:size]
    else:
        y = np.pad(np.tile(y, max(1, size // len(y))), (0, 0))
        y = np.pad(y, (0, size - len(y)))
    y = np.pad(y, 512, mode='reflect')
    w = np.hanning(1025)[:-1]
    fr = np.lib.stride_tricks.sliding_window_view(y, 1024)[::480]
    p = np.abs(np.fft.rfft(fr * w)) ** 2 @ _mel_slaney().T
    m = 10 * np.log10(np.maximum(p, 1e-10)).astype(np.float32)
    net = clap()[0]
    e = net.run(None, {net.get_inputs()[0].name: m[None, None]})[0][0]
    return e / np.linalg.norm(e)


def say(texts):
    """CLAP embeddings of descriptions."""
    _, net, tok = clap()
    out = []
    for text in texts:
        t = tok.encode(text)
        feed = {'input_ids': np.array([t.ids], np.int64), 'attention_mask': np.array([t.attention_mask], np.int64)}
        e = net.run(None, {i.name: feed[i.name] for i in net.get_inputs()})[0][0]
        out.append(e / np.linalg.norm(e))
    return np.array(out)


def test(files):
    from expect import EXPECT
    words = say([e[1] for e in EXPECT])
    for p in files:
        k = next((i for i, e in enumerate(EXPECT) if fnmatch.fnmatch(p.stem, e[0])), None)
        x = decode(p)
        t = tags(x, 527)
        sim = words @ hear(x)
        if k is None:
            print(f'{p.stem:<18} no expectation')
            continue
        good = EXPECT[k][2].split('|')
        rank, best = next(((i + 1, n) for i, (n, _) in enumerate(t) if n in good), (999, '-'))
        # numbered or tuned siblings share a description
        place = 1 + len({EXPECT[i][1] for i in range(len(EXPECT)) if sim[i] > sim[k] and EXPECT[i][1] != EXPECT[k][1]})
        rival = EXPECT[int(np.argmax(sim))][1]
        mark = ' ' if rank <= 5 or place <= 5 else '?' if rank <= 15 or place <= 15 else '!'
        print(f"{mark} {p.stem:<17} tag #{rank:<3} {best} {dict(t).get(best, 0):.2f} | clap #{place:<3} {sim[k]:+.2f}"
              f" ({rival} {sim.max():+.2f}) | {', '.join(f'{n} {v:.2f}' for n, v in t[:4])}", flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('what', nargs='+')
    ap.add_argument('--dir', default=str(HERE.parents[2] / 'public/audio/sfx'))
    ap.add_argument('--say', action='append', default=[])
    ap.add_argument('--top', type=int, default=5)
    ap.add_argument('--test', action='store_true')
    a = ap.parse_args()
    from render import load, select
    load()
    files = [Path(a.dir) / f'{k}.mp3' for k in select(a.what)]
    if a.test:
        return test(files)
    words = say(a.say) if a.say else None
    for p in files:
        x = decode(p)
        line = ', '.join(f'{n} {v:.2f}' for n, v in tags(x, a.top))
        if words is not None:
            line += '  |  ' + ' '.join(f'{v:+.2f}' for v in words @ hear(x))
        print(f'{p.stem:<18} {line}', flush=True)


if __name__ == '__main__':
    main()
