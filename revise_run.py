from pathlib import Path
import json
p=Path('lead.json')
d=json.loads(p.read_text())
if 'prior' not in d:d['prior']=d['rows']
# Seconds relative to the 156 s clip. Manually reviewed multi-harmonic peaks,
# including legato transitions. Lower-register tail is masked by accompaniment.
notes=[(11.535,80),(11.622,82),(11.715,77),(11.803,79),(11.896,80),(11.979,82),(12.055,77),
 (12.133,75),(12.222,77),(12.307,75),(12.388,73),(12.479,72),(12.566,73),(12.652,72),
 (12.811,72),(12.902,70),(12.991,68),(13.074,70),(13.139,67),(13.205,68),(13.276,67),
 (13.328,65),(13.451,67),(13.545,65),(13.622,63),(13.702,65),(13.786,63),(13.876,61),
 (13.957,60),(14.063,65),(14.142,63),(14.206,58),(14.294,63),(14.377,58),(14.56,55),
 (14.691,56),(14.754,58),(14.814,55)]
strings={82:1,80:1,79:1,77:1,75:2,73:2,72:2,70:3,68:3,67:3,65:4,63:4,61:4,60:5,58:5,56:6,55:6}
rows=[n for n in d['prior'] if not 11.5<=n['t']<15.4]
for t,m in notes:
 s=strings[m]
 rows.append(dict(t=t,m=m,s=s,f=m-[0,64,59,55,50,45,40][s],bar=3,review=True))
d['rows']=sorted(rows,key=lambda n:n['t'])
print(len(d['prior']),len(d['rows']),len(notes))
p.write_text(json.dumps(d,ensure_ascii=False))
