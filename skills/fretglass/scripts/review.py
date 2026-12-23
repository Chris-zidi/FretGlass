"""Read-only, recording-specific comparison and layer diagnostics. No cloud clients."""
import json,sys,csv
from pathlib import Path
import numpy as np
import soundfile as sf
import pretty_midi as pm

def load(f):
 return json.loads(f.read_text(encoding='utf-8-sig'))

def compare(config):
 cfg=load(config)
 base=config.parent
 ref=base/cfg['reference']
 if ref.suffix.lower() in ('.mid','.midi'):
  score=pm.PrettyMIDI(str(ref))
  edges=list(score.get_downbeats())
  if not edges or edges[-1]<score.get_end_time():edges.append(score.get_end_time())
  events=[(n.start,n.pitch) for tr in score.instruments if not tr.is_drum for n in tr.notes]
 else:
  d=load(ref)['data']
  assert d['timeSignature']=='4/4'
  edges=list(np.arange(0,d['durationSec'],240/d['tempo']))+[d['durationSec']]
  events=[(n['time'],pm.note_name_to_number(n['note'])) for n in d['events']]
 grid=cfg['boundaries']
 assert len(edges)==len(grid) and np.min(np.diff(grid))>0,'One recording boundary per measure plus final end required'
 observed=load(base/cfg['analysis'])['notes']
 window=cfg.get('tolerance',.155)
 used=set();rows=[]
 for i,(l,r) in enumerate(zip(edges,edges[1:])):
  offsets=[];miss=[]
  for t,m in sorted(events):
   if not l<=t<r:continue
   at=grid[i]+(grid[i+1]-grid[i])*(t-l)/(r-l)
   options=[(abs(n['t']-at),j) for j,n in enumerate(observed) if j not in used and n['m']==m and abs(n['t']-at)<=window]
   if not options:miss.append(pm.note_number_to_name(m));continue
   _,j=min(options);used.add(j);offsets.append(round(1000*(observed[j]['t']-at)))
  rows.append([i+1,grid[i],len(offsets),len(miss),' '.join(miss),round(float(np.median(offsets))) if offsets else ''])
 for i,row in enumerate(rows):
  row.append(' '.join(pm.note_number_to_name(n['m']) for j,n in enumerate(observed) if j not in used and grid[i]<=n['t']<grid[i+1]))
 dest=config.with_suffix('.comparison.csv')
 with dest.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(['bar','seconds','matched','missing','unmatched reference','median ms','extra recording']);w.writerows(rows)
 print('bars',len(rows),'matched',len(used),'of',len(events),'check first',[r[0] for r in sorted(rows,key=lambda r:-r[3])[:5]],dest)

def layers(folder):
 def read(name):
  x,s=sf.read(folder/(name+'.mp3'),dtype='float32',always_2d=True)
  return x.mean(1),s
 o,s=read('other');p,s2=read('piano')
 assert s==s2
 result=[]
 for j in range(0,min(len(o),len(p))-s+1,s):
  def spectrum(x):
   return abs(np.fft.rfft(x[j:j+s]*np.hanning(s)))[:1500]/s
  a,b=spectrum(o),spectrum(p)
  w=np.where((a>1.2*b)&(a>.00018),a,0)
  notes=[]
  for k in w.argsort()[::-1]:
   if not w[k]:break
   if k<140:continue
   name=pm.note_number_to_name(round(pm.hz_to_note_number(k)))
   if name not in notes:notes.append(name)
   if len(notes)==3:break
  db=lambda x:round(float(10*np.log10(np.mean(x[j:j+s]**2)+1e-12)),1)
  result.append([j//s,db(o),db(p),' '.join(notes)])
 dest=folder/'layer-review.csv'
 with dest.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(['second','other dB','piano dB','spectral peaks only']);w.writerows(result)
 print('seconds',len(result),'loudest Other',max(result,key=lambda r:r[1]),dest)

if __name__=='__main__':
 (compare if sys.argv[1]=='compare' else layers)(Path(sys.argv[2]))
