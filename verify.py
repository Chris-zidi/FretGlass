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
# Ascending zero crossings measure the *captured* oscillator frequency,
# including in-between pitches. Base-frequency scheduling alone misses bends.
zc=np.flatnonzero((x[:-1]<=0)&(x[1:]>0))
cross=(zc-x[zc]/(x[zc+1]-x[zc]))/sr+offset-origin
center=(cross[1:]+cross[:-1])/2
measured=69+12*np.log2(1/np.diff(cross)/440)
errors=[]
for n in frames:
 if not (n.get('bend') or n.get('slide')):continue
 inside=(center>=n['t']+.009)&(center<n['e']-.016)
 u=(center[inside]-n['t'])/(n['e']-n['t'])
 expected=np.full(len(u),n['m'],dtype=float)
 for key in ('bend','slide'):
  if key in n:expected+=np.interp(u,*zip(*n[key]))
 assert len(u)>0
 errors.extend(abs(measured[inside]-expected)*100)
print('captured pitch curve error cents median/p95/max',np.round(np.percentile(errors,[50,95,100]),2))
assert np.percentile(errors,95)<5
for sec,target in [(8.37,84),(11.65,82),(11.725,80),(12.088,77),(13.395,65),(15.56,80),(19.72,84),(28.45,91.04),(29.48,91.54),(30.18,90.96)]:
 actual=np.median(measured[abs(center-sec)<.006])
 print('landing',sec,'MIDI',round(actual,2))
 assert abs(target-actual)<.35, 'Missed bend or slide target'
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
