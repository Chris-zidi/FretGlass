"""Reproducible practice overlay for the local 258.8 s Hotel solo cut.

The triplets of pitches are repeating cells in sixteenth notes (not triplets
in time). Guitar 2 is a playable harmony reduction, not an isolated recording.
Never overwrite the v2 chart. Run from FretGlass with .local-work/audio Python.
"""
from pathlib import Path
import json
import numpy as np
import soundfile as sf

# Drum accents, cross-checked against the bass changes. Last bar fades out.
starts = [1.07,4.29,7.51,10.77,14.01,17.25,20.50,23.73,
          26.94,30.22,33.47,36.67,39.92,43.16,46.43,49.68,
          52.88,56.18,59.38,62.66,65.88,69.17,72.40,75.64,
           78.84,82.13,85.41,88.64,91.88,95.13,98.35,101.58,104.76]
# Each entry: high line (string/fret), harmony, optional high/low slide targets.
patterns = [
    ('1/14 1/10 2/12','2/15 2/12 3/11',None),
    ('1/12 1/9 2/11','2/14 2/11 3/11',(18,19)),
    ('1/12 1/9 2/10','2/14 2/10 3/9',None),
    ('1/10 1/7 2/9','2/12 2/9 3/9',(16,17)),
    ('1/10 1/7 2/8','2/12 2/8 3/7',None),
    ('1/10 2/10 3/11','2/10 3/11 4/12',(14,15)),
    ('1/7 2/8 3/9','2/8 3/9 4/9',None),
    ('1/9 2/11 3/11','2/11 3/11 4/11',(14,14)),
]
tuning = [0,64,59,55,50,45,40]
def pair(pattern,slot):
    # On the second halves of even bars, two lines slide up and ring together.
    if slot == 7 and pattern[2]:
        return [(1,[9,7,5,9][patterns.index(pattern)//2]),(2,[11,9,7,7][patterns.index(pattern)//2])]
    return [tuple(map(int,line.split()[slot%3].split('/'))) for line in pattern[:2]]

def snap(y,sr,t):
    # Local spectral flux. Keep the beat grid when a legato note lacks an attack.
    offsets=np.arange(-45,46,5)
    win=np.hanning(1024)[:,None]
    power=[]
    for shift in range(-65,46,5):
        k=round((t+shift/1000)*sr)
        z=np.abs(np.fft.rfft(y[k-512:k+512]*win,axis=0))[6:110]
        power.append(np.sqrt(z))
    flux=np.maximum(0,np.array(power[4:])-power[:-4]).sum(axis=(1,2))
    pick=np.argmax(flux*np.exp(-.5*(offsets/34)**2))
    return round(t+(offsets[pick]/1000 if flux[pick]>1.22*np.median(flux) else 0),3)

def main():
    y,sr=sf.read('hotel-lead.mp3',dtype='float32')
    duration=round(len(y)/sr,3)
    assert abs(duration-108.2)<.005 and y.shape[1]==2
    base=json.loads(Path('hotel-lead.json').read_text('utf8'))
    assert len(base['rows'])==285 and len(base['chords'])==33
    rows=[]
    for i,a in enumerate(starts[24:]):
        bar=i+25
        b=starts[bar] if bar<len(starts) else a+3.24
        p=patterns[i%8]
        times=[snap(y,sr,a+(b-a)*j/16) for j in range(8 if p[2] else 15)]
        # Keep the downbeat seekable. A <=20 ms lead/lag is inside our
        # attack window, so place the paired pickup on the shared bar line.
        if times[0]<=a+.020:
            times[0]=a
        for j,t in enumerate(times):
            slide=j==7 and p[2]
            end=times[j+1] if j+1<len(times) else b-(.38 if slide and bar != 32 else .04)
            for voice,(s,f) in enumerate(pair(p,j)):
                n=dict(bar=bar,t=t,e=round(end,3),s=s,f=f,m=tuning[s]+f,voice=voice,vel=82 if not voice else 71)
                if bar == 33:
                    n['vel']=round(n['vel']*(1-.85*(j/14)**3))
                if slide:
                    d=slide[voice]-f
                    arrival={26:(83.81,83.81),28:(90.32,90.32),30:(96.77,96.84),32:(103.29,103.29)}[bar][voice]
                    u=round((arrival-t)/(end-t),3)
                    n.update(slide=[[0,0],[round(u*.43,3),0],[u,d],[1,d]],kind='上滑接揉弦',
                             bend=[[0,0],[u,0]]+[[round(u+k*(1-u)/18,3),round(.15*np.sin(k*1.97),3)] for k in range(1,19)])
                elif j%3==1 and pair(p,j-1)[voice][0]==s:
                    n['kind']='勾弦'
                elif voice:
                    n['kind']='和声'
                rows.append(n)
    assert all(0<n['t']<n['e']<=duration and 0<=n['f']<=24 for n in rows)
    assert all(a['s']!=b['s'] and a['m']>b['m'] for a,b in zip(rows[::2],rows[1::2]))
    out=dict(starts=starts,duration=duration,duet=rows)
    Path('hotel-review.json').write_bytes((json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    print(len(starts),'bars,',len(rows)//2,'two-part attacks,',duration,'seconds')

if __name__=='__main__':
    main()
