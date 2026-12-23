"""Build an isolated evidence pack. Song-specific bar edits stay separate."""
import json,sys,subprocess
from pathlib import Path
import soundfile as sf,numpy as np,pretty_midi as pm
g,m,p=map(Path,sys.argv[1:4])
out=g.parent/'ensemble'
out.mkdir(exist_ok=True)
def read(path):return json.loads(path.read_text(encoding='utf8'))
a=read(m/'small.json')[0]
b=read(p/'small.json')[0]
gu=read(g/'bp.json')['notes']
def same(n,pool,dt=.085):
 return any(n['midi']==v['midi'] and abs(n['start']-v['start'])<dt for v in pool)
duration=sf.info(g/'mix.wav').duration
tracks={'mix':g/'mix.wav','piano':next(g.glob('*Piano*.wav')),'other':next(g.glob('*Other*.wav')),'guitar':g/'lead.wav'}
levels={}
for key,path in tracks.items():
 x,s=sf.read(path,dtype='float32')
 levels[key]=[round(float(10*np.log10(np.mean(x[j:j+s]**2)+1e-12)),1) for j in range(0,len(x),s)]
 subprocess.run(['ffmpeg','-v','error','-y','-i',path,'-b:a','192k',out/(key+'.mp3')],check=True)
notes=[]
for n in b:
 if not same(n,a) and (n['vel']<52 or n['dur']<.16):continue
 if n['dur']<.065:continue
 t=n['start']
 if notes and t-notes[-1]['t']<.035:t=notes[-1]['t']
 notes.append(dict(t=t,e=round(min(duration,t+n['dur']),3),m=n['midi'],vel=n['vel'],h=int(n['midi']>=60)))
for n in gu:
 j=int(n['start'])
 n['overlap']=same(n,a+b,.1)
 n['relativeDB']=round(levels['guitar'][j]-levels['mix'][j],1)
instrument=pm.PrettyMIDI()
for h in [0,1]:
 track=pm.Instrument(0,name=['Left estimate','Right estimate'][h])
 track.notes=[pm.Note(min(127,int(n['vel'])),n['m'],n['t'],n['e']) for n in notes if n['h']==h and n['e']>n['t']]
 instrument.instruments.append(track)
instrument.write(str(out/'Piano.mid'))
data=dict(duration=duration,levels=levels,notes=notes,guitar=gu,chords=[(a,min(b,duration),c) for a,b,c in read(g/'btc.json') if a<duration] if (g/'btc.json').exists() else [])
(out/'analysis.json').write_text(json.dumps(data),encoding='utf8')
print(len(notes),len(gu),sum(n['overlap'] for n in gu),sum(n['relativeDB']>-24 for n in gu),out)
