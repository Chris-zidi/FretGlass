"""Build reviewable phrase anchors from the trainer outputs for this recording."""
import json,wave,subprocess
from pathlib import Path
import numpy as np
root=Path('.local-work')
notes=json.loads((root/'bp.json').read_text())['notes']
# Selected lead candidates, excluding simultaneous accompaniment. Time is clip-relative.
anchors=[
[(.987,80),(2.219,79),(2.846,82),(3.217,82),(3.496,80),(4.589,80)],
[(5.517,79),(5.599,80),(5.877,79),(6.227,80),(6.447,82),(6.726,82),(6.947,80),(7.724,82),(8.329,84)],
[(9.804,77),(10.432,78),(10.537,77),(11.535,80),(11.756,79),(12.152,75),(12.465,72),(12.895,70),(12.988,68),(13.255,67),(13.324,65),(13.638,63),(13.953,60),(14.127,63),(14.196,58),(14.568,55),(14.765,58)],
[(15.508,80),(16.427,79),(17.286,82),(17.984,80),(18.704,82),(19.238,84),(19.354,82),(19.679,84)],
[(20.574,75),(22.874,75),(23.606,74),(23.978,73),(24.315,72),(24.466,70),(24.652,82),(25.081,84),(25.406,85),(26.522,75),(27.347,74),(27.741,73),(27.882,72),(28.044,82)]]
rows=[]
for bar,phrase in enumerate(anchors,1):
 for sec,m in phrase:
  n=min((a for a in notes if a['midi']==m),key=lambda a:abs(a['start']-sec))
  assert abs(n['start']-sec)<.05
  s=next(i for i,p in enumerate([64,59,55,50,45,40],1) if m-p>=14 or i==6)
  rows.append(dict(t=n['start'],m=m,s=s,f=m-[0,64,59,55,50,45,40][s],bar=bar))
changes=[]
for a,b,label in json.loads((root/'btc.json').read_text()):
 if a>=29 or label=='N':continue
 r={'C#':1,'D#':3,'G#':8,'C':0}[label.split(':')[0]]
 changes.append([round(a,3),r,{1:'D♭',3:'E♭',8:'A♭',0:'Cm'}[r]])
extended=root/'red-review'/'lead-full.wav'
source=extended if extended.exists() else root/'lead.wav'
with wave.open(str(source)) as f:
 x=np.frombuffer(f.readframes(f.getnframes()),'<i2').reshape(-1,2).astype(float)
 env=np.sqrt((x[:len(x)//441*441].reshape(-1,882)**2).mean(1))
# Refresh source features without discarding manually calibrated V3/V4 takes.
chart=Path('lead.json')
saved=json.loads(chart.read_text(encoding='utf8')) if chart.exists() else {}
saved['prior' if 'v3' in saved else 'rows']=rows
if saved.get('duration',0)>29:
 assert extended.exists(), 'Run red_audio.py to preserve the extended harmonic'
 changes.extend(c for c in saved['changes'] if c[0]>=29)
saved.update(changes=changes,env=np.rint(env/env.max()*100).astype(int).tolist())
chart.write_text(json.dumps(saved,ensure_ascii=False),encoding='utf8')
subprocess.run(['ffmpeg','-y','-v','error','-i',str(source),'-b:a','192k','lead.mp3'],check=True)
print(len(rows),len(changes))

