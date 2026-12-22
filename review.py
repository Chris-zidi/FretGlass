"""Diagnostic alignment only. No timing is rewritten from these estimates."""
import json, numpy as np, wave
from synctoolbox.dtw.core import compute_warping_path
from pathlib import Path
rows=json.loads(Path('lead.json').read_text(encoding='utf8'))['rows']
with wave.open('.local-work/lead.wav') as f:
 x=np.frombuffer(f.readframes(f.getnframes()),'<i2').astype(float).reshape(-1,2)
pitches=np.arange(54,88)
bins=np.rint(440*2**((pitches[:,None]-69)/12)*np.arange(1,5)*8192/44100).astype(int)
padded=np.pad(x,((2205,2205),(0,0)))
sal=[]
for j in range(0,len(x),882):
 a=padded[j:j+4410]*np.hanning(4410)[:,None]
 y=np.abs(np.fft.rfft(a,8192,axis=0)).mean(1)
 sal.append(np.log1p(np.maximum.reduce([y[bins+d] for d in range(-2,3)])/20000).mean(1))
sal=np.array(sal)
seconds=np.arange(len(sal))*.02
idx=np.maximum(0,np.searchsorted([r['t'] for r in rows],seconds,'right')-1)
active=np.array([r['m']-54 for r in rows])[idx]
cost=1-(sal[:,active]/np.maximum(.01,sal.max(1)[:,None]))+np.abs(seconds[:,None]-seconds)*.6
_,_,wp=compute_warping_path(cost)
review=[]
for n in rows:
 k=round(n['t']*50)
 aligned=np.median(wp[0,wp[1]==k])*.02
 a=sal[k:k+6].mean(0)
 ratio=a[n['m']-54]/max(.01,a.max())
 review.append([n['t'],n['m'],aligned,ratio,int(abs(aligned-n['t'])>.10 or ratio<.72)])
print('review',sum(r[-1] for r in review),[r[0] for r in review if r[-1]])
np.savetxt('review.csv',review,delimiter=',',fmt='%.3f',header='clip_s,midi,dtw_candidate_s,relative_harmonic_energy,review')
