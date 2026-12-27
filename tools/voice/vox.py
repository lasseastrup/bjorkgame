"""Speaks with VoxCPM2 (Apache-2.0, https://github.com/OpenBMB/VoxCPM): a free model that runs on this computer, without a graphics card.

    python tools/voice/vox.py jobs.json

jobs.json: [{"text": "Hej!", "style": "whispering", "ref": "tools/voice/cast/karla.mp3", "seed": 11, "out": "/tmp/x.mp3"}, …]
Without "ref" the style describes a voice that does not exist yet: that is how the voices in tools/voice/cast were found.
Nobody has lent their voice to them; every reference is a clip this model made up from a few words.

make.py starts this program for speakers with a `vox` entry. The model has an environment of its own:
    python3.12 -m venv ENV && ENV/bin/pip install voxcpm && hf download openbmb/VoxCPM2 --local-dir MODEL
    VOX_PYTHON=ENV/bin/python VOX_MODEL=MODEL python tools/voice/make.py --who karla
It wants 5 GB of memory, and four slow cores need four seconds or more for every second of speech.
"""
import contextlib, io, json, os, subprocess, sys, tempfile, time
import torch

torch.set_num_threads(int(os.environ.get("VOX_THREADS", os.cpu_count() or 4)))
if not hasattr(torch.jit, "script"):
    torch.jit.script = lambda f=None, *a, **k: f if f is not None else (lambda q: q)
import voxcpm.model.voxcpm2 as X


def load(where):
    """In half precision from the start, so that it never needs twice its size."""
    lin, res, own = torch.nn.Linear.__init__, torch.nn.Linear.reset_parameters, X.VoxCPM2Model.__init__

    def small(self, i, o, bias=True, device=None, dtype=None):
        lin(self, i, o, bias, device, dtype or torch.bfloat16)

    def init(self, *a, **k):
        torch.nn.Linear.__init__, torch.nn.Linear.reset_parameters = small, lambda s: None
        try:
            own(self, *a, **k)
        finally:
            torch.nn.Linear.__init__, torch.nn.Linear.reset_parameters = lin, res

    X.VoxCPM2Model.__init__ = init
    try:
        from voxcpm import VoxCPM

        return VoxCPM.from_pretrained(where, load_denoiser=False, optimize=False, device="cpu")
    finally:
        X.VoxCPM2Model.__init__ = own


def wav(f, made={}):
    """The model reads its references as wav files."""
    if f not in made:
        made[f] = os.path.join(tempfile.mkdtemp(), "ref.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f, "-ac", "1", "-ar", "48000", made[f]], check=True)
    return made[f]


def main():
    jobs = [j for j in json.load(open(sys.argv[1])) if not os.path.exists(j["out"])]
    if not jobs:
        return
    m = load(os.environ["VOX_MODEL"])
    sr = m.tts_model.sample_rate
    for n, j in enumerate(jobs):
        t = time.time()
        torch.manual_seed(j["seed"])
        ref = j.get("ref") and wav(j["ref"])
        text = (f"({j['style']})" if j.get("style") else "") + j["text"]
        with contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()):
            x = m.generate(text=text, reference_wav_path=ref, cfg_value=j.get("cfg", 2.0), inference_timesteps=j.get("steps", 10))
        part = j["out"] + ".part.mp3"
        p = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "160k", part], input=x.astype("float32").tobytes(), capture_output=True)
        if p.returncode:
            raise RuntimeError(p.stderr.decode()[-300:])
        os.replace(part, j["out"])
        print(f"{n + 1}/{len(jobs)} {os.path.basename(j['out'])} {len(x) / sr:.1f} s in {time.time() - t:.0f}", flush=True)


if __name__ == "__main__":
    main()
