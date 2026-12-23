# Calibrated to BV1LL4y1T7xn only. Map observed red keys to eighth notes.
import json, bisect
from pathlib import Path
anchors=[366.133,368.8,371.4,374,376.6,379.2,381.733,384.2,386.8,389.4,392.067,394.533,397.2,399.8,402.4,404.9,407.4,410.133,412.733,415.267,417.933,420.4,423,425.733,428.267,430.933,433.4,436.067,438.6,441.067,444]
events={}
for t,e,m in json.loads(Path('.local-work/first-keys.json').read_text()):
 i=bisect.bisect_right(anchors,t+.11)-1
 if not 0<=i<30:continue
 step=(anchors[i+1]-anchors[i])/8
 j=max(0,min(7,round((t-anchors[i])/step)))
 events[i,j,m]=min(8-j,max(1,round((e-t)/step)))
Path('course-notes.json').write_text(json.dumps([list(k)+[events[k]] for k in sorted(events)]))
print(len(events),len(set(k[0] for k in events)))
