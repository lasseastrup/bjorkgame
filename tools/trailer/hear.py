"""Somebody who has never heard the lines listens to the finished sound: what does a speech recogniser write down at each line?"""
import json, re, sys, subprocess, difflib, os
import numpy as np
from edit import ROOT, WORK
S = WORK + '/'
from faster_whisper import WhisperModel
import scipy.io.wavfile as wf; from scipy.signal import resample_poly
src = sys.argv[1] if len(sys.argv) > 1 else S+'sound.wav'; sr,x=wf.read(src); x=resample_poly(x.astype(np.float32).mean(1),1,3).astype(np.float32); said=json.load(open(S+'said.json'))
words=json.load(open(ROOT + '/public/audio/voice/manifest.json'))
m=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=2,local_files_only=True); norm=lambda s: re.sub(r'[^a-zæøåé0-9 ]','',s.lower()).split()
LINES = 'const o = {}; for (const v of Object.values(await import(process.argv[1]))) for (const [k, q] of Object.entries(v ?? {})) if (typeof q?.[1] === "string") o[k] = q[1]; console.log(JSON.stringify(o));'
text = json.loads(subprocess.run(['node', '--input-type=module', '-e', LINES, ROOT + '/src/content/lines.js'], capture_output=True, text=True, check=True).stdout)
def ask(y):
    seg,_=m.transcribe(np.pad(y,(3200,3200)),language='da',beam_size=4,condition_on_previous_text=False,vad_filter=False); return ' '.join(s.text.strip() for s in seg)
def got(t,want):
    h=' '.join(norm(t)).replace(' ',''); w=norm(want); n=0
    for q in w: n += q in h or any(difflib.SequenceMatcher(None,q,h[k:k+len(q)]).ratio()>.74 for k in range(0,max(1,len(h)-len(q)+1)))
    return n/max(1,len(w))
only=sys.argv[2].split(',') if len(sys.argv)>2 else None; parts={}
for a,b,i in said:
    if only and i not in only: continue
    y=x[max(0,int((a-0.15)*16000)):int((b+0.3)*16000)]; tx=[q for q in text.get(i,'').split() if norm(q)]; ti=words[i].get('words') or []; full=[(q,*ti[k]) for k,q in enumerate(tx) if k<len(ti)]; frm=float(json.load(open(S+'cuts.json')).get(f'{a:.2f}',0))
    w=[q for q in (full or []) if q[1]>=frm-0.1 and q[1]<frm+(b-a)-0.05]; want=' '.join(q[0] for q in w) if w else text.get(i,''); t=ask(y); print(f'{a:6.2f} {i:9s} {got(t,want)*100:4.0f} %  {t[:90]}   ⟵ {want[:90]}',flush=True)
