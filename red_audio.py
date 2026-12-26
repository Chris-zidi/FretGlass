"""Build the Red Swan practice cut from the supplied full WAV, retaining the harmonic tail."""
from pathlib import Path
import json
import os
import random
import shutil
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy import signal

work = Path('.local-work')
cache = work/'red-review'
cache.mkdir(exist_ok=True, parents=True)


def separate(wave):
    # Leave six seconds after the practice cut for separation context.
    os.environ.setdefault('TORCH_HOME', str((work/'torch').resolve()))
    import torch
    from demucs.pretrained import get_model
    from demucs.apply import apply_model
    random.seed(18)
    torch.manual_seed(18)
    net = get_model('htdemucs_6s')
    x = torch.from_numpy(wave.T.astype('float32'))
    ref = x.mean(0)
    normalized = (x-ref.mean()) / ref.std()
    with torch.no_grad():
        stems = apply_model(net, normalized[None], device='cuda' if torch.cuda.is_available() else 'cpu',
                            shifts=2, overlap=.45, split=True)
    return (stems[0, net.sources.index('guitar')]*ref.std()+ref.mean()).cpu().numpy().T


def recover_tail(mix, stem, sr):
    # Restore only measured bands of the missing high note from the recording.
    # Keep the original phase and timing. No synthesized audio in either file.
    start = 28*sr
    opts = dict(fs=sr,nperseg=2048,noverlap=1920)
    for ch in (0,1):
        residual = mix[start:,ch]-stem[start:,ch]
        f,t,z = signal.stft(residual,**opts)
        time = t+28-(.33853 if ch else 0)
        gate = np.interp(time,[28.39,28.425,30.44,30.91],[0,1,1,0])
        mask = np.zeros_like(f)
        for h,weight in [(1,.94),(2,.68),(3,1),(4,.77),(5,.55)]:
            distance = abs(f-1585*h)
            mask += weight*np.interp(distance,[0,47*h+8,66*h+36],[1,1,0])
        _,audio = signal.istft(z*mask[:,None]*gate,**opts)
        stem[start:,ch] += audio[:len(residual)]
    return np.clip(stem,-.99,.99)


def build(src):
    raw,sr = sf.read(src,start=156*44100,frames=38*44100)
    assert sr==44100 and raw.shape==(38*sr,2)
    old,r = sf.read(work/'mix.wav')
    original,s = sf.read(work/'lead.wav')
    assert r==s==sr and old.shape==original.shape and np.max(abs(old-raw[:len(old)]))<.00004
    extra = cache/'guitar38.wav'
    if not extra.exists():
        print('1/3 重新分离尾句',flush=True)
        sf.write(extra,separate(raw),sr)
    extended,r = sf.read(extra)
    assert sr==r and extended.shape==raw.shape
    print('2/3 合并分轨并恢复高音',flush=True)
    chart = json.loads(Path('lead.json').read_text(encoding='utf8'))
    frames = round(chart['duration']*sr)
    mix,stem = raw[:frames],extended[:frames].copy()
    blend = np.interp(np.arange(len(old))/sr,[27.9,28.27],[0,1])[:,None]
    stem[:len(old)] = (1-blend)*original+blend*stem[:len(old)]
    recover_tail(mix,stem,sr)
    print('3/3 导出原声和吉他分轨',flush=True)
    for name,clip in [('red-swan',mix),('lead',stem)]:
        wav = cache/(name+'-full.wav')
        sf.write(wav,clip,sr)
        out = Path(name+'.mp3')
        backup = cache/(name+'-v4.mp3')
        if out.exists() and not backup.exists():
            shutil.copy2(out,backup)
        path = cache/(name+'-next.mp3')
        subprocess.run(['ffmpeg','-y','-v','error','-i',str(wav),'-b:a','192k',str(path)],check=True)
        assert sf.info(path).frames==frames
        path.replace(out)
    print('完成',frames/sr,'秒')

if __name__=='__main__':
    build(Path(sys.argv[1]) if len(sys.argv)>1 else next(Path('D:/Desktop').glob('*5fd30eb8.wav')))
