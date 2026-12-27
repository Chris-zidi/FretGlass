"""Package just the timed note events. Never embed recordings or model caches."""
from pathlib import Path
import json

root=Path('.local-work/lilac')
read=lambda name: json.loads((root/(name+'-notes.json')).read_text(encoding='utf8'))
strings=read('string')
guitar=read('guitar')
layers={}
for kind,data,field in [('strings',strings,'notes'),('guitar',guitar,'notes'),('arrangement',guitar,'arrangement')]:
    notes=sorted(data[field],key=lambda n:(n['t'],n['m']))
    assert all(21<=n['m']<=108 and 0<=n['t']<n['e']<=120 for n in notes)
    assert kind!='arrangement' or all(n['source']=='arrangement' for n in notes)
    tips=data['practice' if kind=='arrangement' else 'highlights']
    for tip in tips:
        # Include the pickup rather than looping after the onset.
        early=[n['t'] for n in notes if n['t']<tip['t']<n['t']+.45]
        if early:
            tip['t']=round(min(early),3)
    layers[kind]={'tips':tips,'notes':[{k:n[k] for k in ('t','e','m','vel','confidence','s','f','stroke') if k in n} for n in notes]}
    print(kind,len(notes))
Path('lilac-layers.json').write_text(json.dumps(layers,ensure_ascii=False,separators=(',',':')),encoding='utf8')
