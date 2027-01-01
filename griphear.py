"""Build ordered ear checks. One short reference, then the unfiltered stronger
guitar channel at 0.65x per note. Keep all actual clips in .local-work only.
Run luft_outside.py first to create the pitch-preserving practice stem.
"""
from pathlib import Path
import json
import subprocess
import csv
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parent
OUT = ROOT / '.local-work' / 'luft' / 'evidence'
RATE = 16000
SPEED = .65


def samples(seconds):
    return int(round(seconds * RATE))


def faded(a):
    y = a.copy()
    for j in range(y.shape[1]):
        y[:, j] *= .76 / max(.005, np.max(abs(y[:, j])))
    y[:80] *= np.linspace(0, 1, 80)[:, None]
    y[-256:] *= np.linspace(1, 0, 256)[:, None]
    return y


def build():
    slow, sr = sf.read(OUT / 'guitar-065.wav', dtype='float32', always_2d=True)
    slow = resample_poly(slow, RATE, sr, axis=0)
    code = """const d=require('./luft_practice.cjs')
    console.log(JSON.stringify(d.tracks.actual.flatMap((g,i)=>g.notes.filter(n=>n.outside).map(n=>({
      ...n,bar:d.at(g.t).bar,end:d.tracks.actual[i+1]?.t??g.e
    })))))"""
    rows = json.loads(subprocess.check_output(['node', '-e', code], cwd=ROOT))
    assert len(rows) == 153
    clips, index = [], []
    for i, n in enumerate(rows):
        # Include the pick attack and some room for time-stretcher latency.
        a = samples(n['t']/SPEED - .095)
        b = samples(min(n['t'] + .22, n['end'] - .018)/SPEED)
        chord = slow[a:b]
        hz = 440 * 2**((n['m'] - 69) / 12)
        time = np.arange(len(chord)) / RATE
        # Only choose the clearer channel. No band filtering, no added pitch.
        weight = np.hanning(len(time)) * np.exp(-2j*np.pi*hz*time)
        channel = int(np.argmax(abs(weight @ chord)))
        heard = faded(chord[:, channel:channel+1]).ravel()
        u = np.arange(samples(.225)) / RATE
        ref = sum(g * np.sin(2*np.pi*k*hz*u) for k,g in [(1,.41),(2,.11),(3,.04)])
        ref *= np.exp(-6*u) * np.minimum(1,u/.005) * np.minimum(1,(.225-u)/.015)
        piece = np.zeros(samples(.95))
        piece[:len(ref)] = ref
        piece[samples(.29):samples(.29)+len(heard)] = heard
        clips.append(piece)
        index.append([i+1,n['bar'],n['strokeId'],n['t'],n['m'],n['s'],n['f'],'LR'[channel],round(i*.95,3)])
    with (OUT/'listen.csv').open('w',encoding='utf8',newline='') as f:
        writer = csv.writer(f)
        writer.writerow('id bar stroke t pitch string fret channel offset'.split())
        writer.writerows(index)
    sf.write(OUT/'listen.wav',np.concatenate(clips),RATE,subtype='PCM_16')
    print('Ear check:',len(index),'reference + stem pairs in',OUT)


if __name__ == '__main__':
    build()
