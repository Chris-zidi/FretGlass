import json,numpy as np
from pathlib import Path
d=json.loads(Path('.local-work/test.json').read_text(encoding='utf8'))
v=d['checks']
sr,origin,offset=v[0][6:9]
frames=json.loads(Path('lead.json').read_text(encoding='utf8'))['rows']
blocks=np.array(d['audioSamples'])
# Preserve capture order. Flag duplicate timestamps even if the clock recovers.
drift=blocks[:,0]-blocks[0,0]-np.arange(len(blocks))*128
print('timestamp anomalies',np.count_nonzero(drift),'max samples',abs(drift).max())
assert abs(drift).max()<=128 and drift[-1]==0 and np.count_nonzero(drift)<=3
assert blocks.shape[1]==129
x=np.pad(blocks[:,1:].flatten(),(int(blocks[0,0]),0))
print('captured blocks',len(blocks))
idx=np.flatnonzero(abs(x)>.025)
edges=idx[np.r_[True,np.diff(idx)>.012*sr]]
print('samples,frames,events',len(x),len(v),len(edges))
t=np.array([n['t'] for n in frames])
wave=edges/sr+offset-origin
visual=np.array([min([a[0] for a in v if a[1]==i],default=np.nan) for i in range(len(t))])
print('wave',np.round(wave[:10],3))
print('timing error ms median,p95,max',np.round(np.nanpercentile(abs(visual-t)*1000,[50,95,100]),2))
print('missed,tip mismatch',np.isnan(visual).sum(),sum(a[4]>.001 for a in v))
if len(edges)==len(t):
 print('wave vs score ms',np.percentile(abs(wave-t)*1000,[50,95,100]))
 print('first rendered vs waveform ms',np.nanpercentile(abs(visual-wave)*1000,[50,95,100]))
 np.savetxt('sync.csv',np.c_[t,wave,visual,(visual-wave)*1000],delimiter=',',header='score_s,synth_s,first_frame_s,delta_ms',fmt='%.5f')

