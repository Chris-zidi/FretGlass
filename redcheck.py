"""Review both score revisions against the same source and stem, not the synth.
Usage: .local-work/audio/Scripts/python.exe -X utf8 redcheck.py [original.wav]
"""
from pathlib import Path
import csv
import json
import sys

import numpy as np
import soundfile as sf
from scipy.signal import correlate, find_peaks

work=Path('.local-work')
out=work/'red-review'
out.mkdir(exist_ok=True)
src=Path(sys.argv[1]) if len(sys.argv)>1 else next(Path('D:/Desktop').glob('*5fd30eb8.wav'))
data=json.loads(Path('lead.json').read_text(encoding='utf8'))
full,sr=sf.read(src,start=156*44100,frames=round(data['duration']*44100))
mix,s=sf.read(out/'red-swan-full.wav')
solo,r=sf.read(out/'lead-full.wav')
assert s==r==sr==44100 and full.shape==mix.shape==solo.shape
assert np.max(abs(full-mix))<.00004, 'This is not the source used by the cached separation'
for name,ref in [('red-swan.mp3',full),('lead.mp3',solo)]:
    y,r=sf.read(name)
    assert sr==r
    lag=correlate(y.mean(1),ref.mean(1)).argmax()-len(ref)+1
    print(name,'lag samples',lag)
    assert abs(lag)<sr*.003
rows=data['rows']
tail=rows[-1]
assert tail['harmonic']==12 and tail['m']==91 and tail['f']==15
for at,target in [(28.56,1567),(29.48,1618),(30.16,1566)]:
    for label,track in [('original',full),('lead file',y)]:
        i=round(sr*at)
        spectrum=abs(np.fft.rfft(track[i-1200:i+1200,0]*np.hanning(2400),16384))
        f=np.fft.rfftfreq(16384,1/sr)
        # A vocal overlaps the fundamental, check its third harmonic as well.
        band=np.where((f>4500)&(f<4990))[0]
        partial=band[spectrum[band].argmax()]
        print(label,at,'third partial / 3 Hz',round(f[partial]/3,1))
        assert abs(f[partial]/3-target)<28 and spectrum[partial]>2
old=data['v3']
times=np.arange(*data['run'],.005)
# The fast lead is left-heavy. Estimate repeated stereo delay directly.
left,right=solo[11*sr:15*sr].T
delay=round(.3*sr)+np.argmax(correlate(right,left)[len(left)-1+round(.3*sr):len(left)-1+round(.38*sr)])
print('stereo echo ms',round(1000*delay/sr,2))
pitches=np.arange(47,89,.125)
harmonics=np.arange(1,11)
freq=440*2**((pitches-69)/12)
bins=np.round(freq[:,None]*harmonics*8192/sr).astype(int)
window=np.hanning(1810)[:,None]
def spectrum(audio,n):
    a=audio[n-905:n+905]
    return abs(np.fft.rfft(a*window,8192,axis=0)).T
def peaks(audio):
    results=[]
    for sec in times:
        n=round(sec*sr)
        l,r=spectrum(audio,n)
        echo=spectrum(audio,n-delay)[0]
        # No score pitch, onset, scale or string data is fed to this detector.
        direct=l/(l+.8*r+.8*echo+.35)
        mag=np.log1p(1.7*l*direct**2.4)[bins]
        local=np.pad(mag,((6,6),(0,0)),mode='edge')
        contrast=mag*1.45-(local[12:]+local[:-12])*.5
        strength=contrast@harmonics**(-.55)*(freq/220)**.24
        candidates=find_peaks(strength,distance=8)[0]
        best=candidates[np.argsort(-strength[candidates])[:4]]
        results.append(pitches[best])
    return np.asarray(results)
def pitch(n,time):
    if time>=n.get('e',29):return np.nan
    base=n['m']
    for key in ('bend','slide'):
        if key in n:
            base+=np.interp((time-n['t'])/(n['e']-n['t']),*zip(*n[key]))
    return base
def track(notes):
    starts=[n['t'] for n in notes]
    return np.array([pitch(notes[np.searchsorted(starts,t,'right')-1],t) for t in times])
new,previous=track(rows),track(old)
valid=np.isfinite(new)
for title,audio in [('source',full),('stem',solo)]:
    lead=peaks(audio)
    for version,line in [('old',previous),('new',new)]:
        # Same time points for both versions. Counts are agreement, not accuracy.
        delta=abs(line[:,None]-lead)[valid]
        print(title,version,'within 50 cents, top1/top3 / active windows',
              (delta[:,0]<=.5).sum(),(delta[:,:3].min(1)<=.5).sum(),len(delta))
    if title=='source':raw=lead
    else:stem=lead
with (out/'notes.csv').open('w',newline='',encoding='utf-8-sig') as f:
    writer=csv.writer(f)
    writer.writerow(['录音秒','片段秒','结束秒','起始MIDI','弦','品','奏法建议','原声前三候选覆盖','分轨前三候选覆盖','需复听'])
    for n in rows:
        if not times[0]<=n['t']<data['run'][1]:continue
        interior=(times>=n['t']+.009)&(times<n['e']-.009)
        def match(p):
            return np.mean(np.min(abs(p[interior,:3]-new[interior,None]),axis=1)<=.5)
        a,b=match(raw),match(stem)
        warn=n.get('review') or max(a,b)<.5
        if warn: print('review',n['t'],n['m'],round(a,2),round(b,2))
        writer.writerow([round(n['t']+156,3),n['t'],n['e'],n['m'],n['s'],n['f'],n.get('kind',''),round(a,2),round(b,2),'是' if warn else ''])
