from pathlib import Path
import json, numpy as np,soundfile as sf
work=Path('.local-work')
def read(f):return json.loads(f.read_text('utf8'))
def job(prefix):return next((work/'jobs').glob(prefix+'*'))/'.local-work'
pack=read(work/'lilac/analysis.json')
a,b=[read(job(x)/'small.json')[0] for x in ('2495f7','15fbcd')]
ref=read(work/'ref-play')['data']
assert ref['tempo']==120 and ref['durationSec']==110 and ref['noteCount']==437
grid=[.263,2.137,4.11,6.032,7.898,9.811,11.733,15.505,17.482,19.305,21.23,23.156,25.05,26.945,28.88,
30.974,32.885,34.786,36.717,38.625,40.474,42.385,44.239,46.191,48.148,50.035,51.985,53.909,55.736,57.628,59.587,
62.016,63.897,65.796,67.655,69.596,71.524,73.433,75.322,77.315,79.136,81.034,82.913,84.85,86.715,88.613,90.593,
92.551,94.425,96.348,98.16,100.022,101.994,103.885,105.959,108.19]
assert len(grid)==56
(work/'lilac-review.json').write_text(json.dumps(dict(reference='ref-play',analysis='lilac/analysis.json.orig',boundaries=grid)),encoding='utf8')
# Independently score piano onsets against narrow-band energy in the separated recording.
x,s=sf.read(next(job('4effaf').glob('*Piano*.wav')),dtype='float32');x=x.mean(1)
def power(t,m):
 z=x[max(0,int(t*s)):max(0,int(t*s)) + 7800]
 f=440*2**((m-69)/12)
 return abs(np.dot(z*np.hanning(len(z)),np.exp(2j*np.pi*f*np.arange(len(z))/s)))/len(z)
def midi(n):
 return 12*(int(n[-1])+1)+'C C# D D# E F F# G G# A A# B'.split().index(n[:-1])
rows=[];notes=[]
for i,(l,r) in enumerate(zip(grid,grid[1:])):
 events=[n for n in ref['events'] if 2*i<=n['time']<2*i+2]
 bar=[];miss=[];offset=[]
 def add(m,t,d,h,v,beats):
  bar.append(dict(m=m,t=round(t,3),e=round(t+d,3),vel=int(v),h=h,beats=beats,bar=i+1))
 for n in events:
  beat=n['time']-2*i
  at=l+beat*((r-l)/2 if i!=6 else .98)
  m=midi(n['note'])
  pool=[q for q in a+b if q['midi']==m and abs(q['start']-at)<.155]
  if not pool:
   miss.append(m);continue
  q=min(pool,key=lambda q:abs(q['start']-at))
  offset.append(round(1000*(q['start']-at)))
  t=min(r-.04,max(l,q['start']))
  d=min(n['duration']*.97,max(.085,q['dur']))
  add(m,t,d,int(n['hand']=='right'),q['vel'],n['duration']*2)
 extra=[]
 for q in b:
  t,m=q['start'],q['midi']
  if not l-.035<=t<r-.035 or q['dur']<.11 or q['vel']<42:continue
  if any(k['m']==m and abs(k['t']-t)<.18 for k in bar+notes[-12:]):continue
  if not any(v['midi']==m and abs(v['start']-t)<.065 for v in a):continue
  if power(t,m)<max(.00035,1.22*power(t-.186,m)):continue
  extra.append(m)
  add(m,max(l,t),min(.94,q['dur']),int(m>=60),q['vel'],min([.25,.5,1,2],key=lambda z:abs(.48*z-q['dur'])))
 # Keep performed attacks. Collapse chord spread only inside 45ms.
 bar.sort(key=lambda n:n['t'])
 start=-1
 for n in bar:
  if n['t']-start>.055:start=n['t']
  if start-l<.07:start=l
  n['t']=start
  if i==2 and n['m']==67:n['h']=0
  if i==45 and n['m']>=56:n['h']=1
  if i>=47 and n['m']<76:n['h']=0
  if i in (31,32,33,34,35,36,37,38,39,40,41,42,43,44) and n['m']>=53:n['h']=1
 notes.extend(bar)
 rows.append(dict(at=l,total=len(events),matched=len(offset),miss=miss,extra=extra,ms=round(np.median(offset)) if offset else None))
assert all(grid[n['bar']-1]<=n['t']<grid[n['bar']] for n in notes)
assert len({(n['t'],n['m']) for n in notes})==len(notes)
import csv
def label(m):return 'C C# D D# E F F# G G# A A# B'.split()[m%12]+str(m//12-1)
with (work/'lilac-audit.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f)
 w.writerow(['极琴小节','参考秒','录音秒','参考起音数','同音匹配数','起音偏差中位数ms','仅参考谱','录音额外候选','练习谱起音数'])
 for i,r in enumerate(rows):
  w.writerow([i+1,i*2,r['at'],r['total'],r['matched'],r['ms'],' '.join(map(label,r['miss'])),' '.join(map(label,r['extra'])),sum(n['bar']==i+1 for n in notes)])
print(len(notes),sum(q['matched'] for q in rows))
for i,q in enumerate(rows):print(i+1,q['matched'],q['miss'],q['extra'])
(work/'audit.json').write_text(json.dumps(dict(rows=rows,notes=notes)))
# Preserve raw evidence and regenerate the local two-hand practice file.
import pretty_midi as pm
from shutil import copyfile
folder=work/'lilac'
for f in ['analysis.json','Piano.mid']:
 if not (folder/(f+'.orig')).exists():copyfile(folder/f,folder/(f+'.orig'))
assert len(rows)==55 and all(n['t']<n['e'] for n in notes)
out=pm.PrettyMIDI()
for h in [0,1]:
 track=pm.Instrument(0,name=['Left','Right'][h])
 track.notes=[pm.Note(n['vel'],n['m'],n['t'],n['e']) for n in notes if n['h']==h]
 out.instruments.append(track)
out.write(str(folder/'Piano.mid'))
pack.update(notes=notes,rows=rows)
(folder/'analysis.json').write_text(json.dumps(pack),encoding='utf8')
