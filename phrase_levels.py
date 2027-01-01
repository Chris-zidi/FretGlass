"""Extract a coarse, non-audio phrase contour for practice. No transcription."""
import argparse
import subprocess
import json
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parent
WORK = ROOT/'.local-work'
STORE = ROOT/'phrase-levels.json'


def phrase(wav):
    # 500 ms RMS, winsorised and smoothed over adjacent windows. Never
    # interpret drums, reverb or the loudest singer as piano note velocity.
    audio=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(wav),'-vn',
                                   '-ar','16000','-ac','2','-f','f32le','-'])
    samples=np.frombuffer(audio,dtype='<f4')
    x=10*np.log10(1e-12+np.mean(samples[:len(samples)//16000*16000].reshape(-1,16000)**2,axis=1))
    loud=x[x>max(-70,np.max(x)-36)]
    if len(loud)<4:
        raise ValueError(f'No usable contour: {wav.name}')
    lo,mid,hi=np.percentile(loud,[10,50,90])
    curve=np.clip((x-mid)/max(5,(hi-lo)*.65),-1,1)
    return np.rint(np.convolve(np.pad(curve,2,mode='edge'),[1,2,3,2,1],'valid')*10).astype(int).tolist()


def sources():
    files={'small':WORK/'piano.mp3'}
    for sid in ('first','forest','lilac','moonlight','bach','genshin','date','luft','chopin','chopin-var','chopin-full'):
        files[sid]=WORK/sid/'piano.mp3'
    for file in sorted((ROOT/'takes').glob('*.json')):
        raw=json.loads(file.read_bytes())
        files[raw['recording']]=WORK/raw['recording']/raw['take'].get('original','piano.mp3')
    return files


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('ids',nargs='*')
    p.add_argument('--check',action='store_true')
    args=p.parse_args()
    data=json.loads(STORE.read_bytes()) if STORE.exists() else {}
    files=sources()
    for sid in args.ids or files:
        contour=phrase(files[sid])
        if args.check and data.get(sid)!=contour:
            raise SystemExit('Recheck source and regenerate contour: '+sid)
        data[sid]=contour
    if not args.check:
        STORE.write_bytes((json.dumps(data,sort_keys=True,separators=(',',':'))+'\n').encode())
    print('Phrase references OK:',len(args.ids or files))
