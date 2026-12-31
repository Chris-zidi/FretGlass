"""Build an independent local playback clock and piano AMT cache for one take."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

import numpy as np

ROOT = Path(__file__).resolve().parent

def prepare(song, source, shift):
    if not re.fullmatch('[a-z][a-z0-9-]+', song):
        raise ValueError('Use a short lowercase song ID')
    out=ROOT/'.local-work'/song
    out.mkdir(exist_ok=True)
    raw=source.read_bytes()
    key=dict(sha256=hashlib.sha256(raw).hexdigest(), shift=shift)
    stamp=out/'take-source.json'
    wav=out/'piano.wav'
    if stamp.exists() and key==json.loads(stamp.read_bytes()) and all((out/n).exists() for n in
            ('amt.json','piano.wav','piano.mp3','piano-c.mp3')):
        print('using cached AMT',song)
        return
    if (out/'amt.json').exists() and not stamp.exists():
        raise ValueError('Different pipeline already owns this folder. Use a new ID.')
    def convert(dst,*args):
        subprocess.run(['ffmpeg','-v','error','-nostdin','-y','-i',str(source),'-vn',
                        '-ar','44100','-ac','2',*args,str(dst)],check=True)
    convert(wav,'-c:a','pcm_s24le')
    if source.suffix.lower()=='.mp3':
        if source.resolve()!=(out/'piano.mp3').resolve():
            shutil.copyfile(source,out/'piano.mp3')
    else:
        convert(out/'piano.mp3','-b:a','256k')
    convert(out/'piano-c.mp3','-af',f'rubberband=pitch={2**(shift/12):.8f}:transients=crisp:pitchq=quality','-b:a','192k')
    sys.path.insert(0,str(ROOT.parent/'hotel-california-chord-trainer/backend'))
    import piano_amt
    data=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',wav,
                   '-ar','16000','-ac','1','-f','f32le','-']),'<f4').copy()
    notes,pedals=piano_amt.transcribe_audio(data)
    (out/'amt.json').write_text(json.dumps([notes,pedals]),encoding='utf8')
    stamp.write_text(json.dumps(key))
    print(song, len(notes),'attacks',len(pedals),'pedals',len(data)/16000,'s')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('song')
    p.add_argument('source',type=Path)
    p.add_argument('shift',type=int)
    a=p.parse_args()
    prepare(a.song,a.source,a.shift)
