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
assert len(edges)==len(t), 'Expected one isolated waveform attack for each Red Swan score row'
assert len(d['starts'])==len(t), 'Wrong number of oscillator starts'
assert np.allclose(np.asarray(d['starts'])+offset-origin,t,atol=.0001,rtol=0), 'Score scheduling mismatch'
missed=np.isnan(visual).sum()
mismatch=sum(a[4]!=0 for a in v)
print('missed notes, board mismatches',missed,mismatch)
assert not missed and not mismatch
# The first note is already on screen before the first scheduled sound.
# Compare later attacks to the audio output timestamp at the DOM observation,
# separately from the time displayed by the player itself.
seen=np.array([next(a[9] for a in v if a[1]==i) for i in range(len(t))])+offset-origin
def report(label,delta):
 stats=np.percentile(abs(delta)*1000,[50,95,100])
 print(label,'ms median/p95/max',np.round(stats,2))
 return stats
audio=report('wave vs score',wave-t)
report('first player position vs waveform',visual-wave)
render=report('first board frame vs waveform (after pre-roll)',seen[1:]-wave[1:])
assert audio[-1]<5, 'Waveform onset exceeds 5 ms from score'
assert render[1]<40 and render[-1]<80, 'Board is more than two display frames late at p95 or missed a fast note'
np.savetxt('sync.csv',np.c_[t,wave,visual,(visual-wave)*1000],delimiter=',',header='score_s,synth_s,first_frame_s,delta_ms',fmt='%.5f')
