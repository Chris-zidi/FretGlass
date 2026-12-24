"""Prepare a performance MIDI and a separately quantized two-staff reading edition."""
from pathlib import Path
import json,pretty_midi as pm,numpy as np,xml.etree.ElementTree as ET
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--practice',action='store_true',help='Isolated new-song output, no inherited title or key')
parser.add_argument('--tempo',type=float,default=112)
args=parser.parse_args()
title='Practice' if args.practice else 'Small Happiness'
notes,pedals=json.loads(Path('.local-work/small.json').read_text())
tk=[n for inst in pm.PrettyMIDI('.local-work/small.mid').instruments for n in inst.notes]
groups=[]
for n in notes:
 match=any(n['midi']==k.pitch and abs(k.start-n['start'])<.055 for k in tk)
 if not match and (n['dur']<.1 or n['vel']<32):continue
 if not groups or n['start']-groups[-1][0]['start']>.062:groups.append([])
 groups[-1].append(n)
starts=[float(np.median([n['start'] for n in g])) for g in groups]
track=pm.PrettyMIDI(initial_tempo=args.tempo)
track.instruments=[pm.Instrument(0,name=name) for name in ['Right','Left']]
result=[];tick=0;blocks=[]
for j,g in enumerate(groups):
 at=starts[j]
 span=np.diff(starts[max(j-10,0):j+11]);typ=np.median([v for v in span if .19<v<.4] or [.27])
 if j:tick+=max(1,round((at-starts[j-1])/typ*2))
 g.sort(key=lambda n:n['midi'])
 def cost(i):
  value=0
  for hand,sub in enumerate([g[:i],g[i:]]):
   if not sub:continue
   width=sub[-1]['midi']-sub[0]['midi']
   value+=max(width-12,0)**2*20+max(len(sub)-5,0)*100
   for n in sub:
    value+=max((n['midi']-65.5)*(1 if hand==0 else -1),0)
  if len(g)>1 and (i==len(g) or i==0) and g[-1]['midi']-g[0]['midi']>=10:value+=6
  return value
 split=min(range(len(g)+1),key=cost)
 block=[[],[]]
 for i,n in enumerate(g):
  h=int(i>=split);m=n['midi'];vel=n['vel'];d=n['dur']
  track.instruments[1-h].notes.append(pm.Note(vel,m,n['start'],n['start']+d))
  block[h].append(m)
  result.append(dict(m=m,t=round(at,3),e=round(at+d,3),h=h,bar=tick//16+1,beats=max(.25,round(d/typ*2)/4),vel=vel))
 blocks.append((tick,block))
for p in pedals:
 for inst in track.instruments:
  for val,at in [(127,p['start']),(0,p['start']+p['dur'])]:inst.control_changes.append(pm.ControlChange(64,val,at))
# The reading edition has one voice per hand. Separate physical touch
# from pedal resonance. Never apply this inference to imported scores.
following=[float('inf')]*2
stop=len(result)
for group in reversed(groups):
 chord=result[stop-len(group):stop]
 stop-=len(group)
 for n,raw in zip(chord,group):
  h=n['h']
  candidates=[k for k in tk if k.pitch==n['m'] and abs(k.start-raw['start'])<.055]
  k=min(candidates,key=lambda k:abs(k.start-raw['start']),default=None)
  duration=n['e']-n['t']
  gap=following[h]-n['t']
  contact=min(duration,k.end-k.start if k else duration,gap-min(.028,.1*gap))
  n['touch']=round(n['t']+max(.008,contact),3)
  n['beats']=max(.25,round(n['beats']*contact/duration*4)/4)
 for n in chord:following[n['h']]=n['t']
track.write(title+'.mid')
Path('practice.json' if args.practice else 'small.json').write_text(json.dumps(result,separators=(',',':')))
def tag(p,k,v=None,**kw):
 e=ET.SubElement(p,k,kw)
 if v is not None:e.text=str(v)
 return e
root=ET.Element('score-partwise',version='4.0')
tag(tag(root,'work'),'work-title','Practice (estimated 4/4)' if args.practice else 'Small Happiness · Love Letter (transcription draft)')
tag(tag(tag(root,'part-list'),'score-part',id='P1'),'part-name','Piano')
part=tag(root,'part',id='P1')
for b in range(tick//16+1):
 measure=tag(part,'measure',number=str(b+1))
 if b==0:
  a=tag(measure,'attributes');tag(a,'divisions',4)
  if not args.practice:tag(tag(a,'key'),'fifths',-2)
  ts=tag(a,'time');tag(ts,'beats',4);tag(ts,'beat-type',4);tag(a,'staves',2)
  for num,sign,line in [('1','G',2),('2','F',4)]:
   c=tag(a,'clef',number=num);tag(c,'sign',sign);tag(c,'line',line)
  tag(measure,'sound',tempo=f'{args.tempo:g}')
 for h in [1,0]:
  if not h:tag(tag(measure,'backup'),'duration',16)
  events={a%16:g[h] for a,g in blocks if a//16==b and g[h]}
  starts2=sorted({0,16,*events})
  for s,e in zip(starts2,starts2[1:]):
   remaining=e-s
   for d,typ in [(16,'whole'),(8,'half'),(4,'quarter'),(2,'eighth'),(1,'16th')]:
    if remaining<d:continue
    for k,m in enumerate(events.get(s,[None])):
     n=tag(measure,'note')
     if m is None:tag(n,'rest')
     else:
      if k:tag(n,'chord')
      pitch=tag(n,'pitch');pc=m%12
      tag(pitch,'step','CDDEEFGGAABB'[pc])
      if pc in (1,3,6,8,10):tag(pitch,'alter',-1)
      tag(pitch,'octave',m//12-1)
      if remaining!=e-s:tag(n,'tie',type='stop')
      if remaining>d:tag(n,'tie',type='start')
     tag(n,'duration',d);tag(n,'voice',2-h);tag(n,'type',typ);tag(n,'staff',2-h)
     if m and (remaining!=e-s or remaining>d):
      notation=tag(n,'notations')
      if remaining!=e-s:tag(notation,'tied',type='stop')
      if remaining>d:tag(notation,'tied',type='start')
    remaining-=d
ET.ElementTree(root).write(title+'.musicxml',encoding='UTF-8',xml_declaration=True)
print(len(result),len(groups),tick//16+1,starts[-1])
