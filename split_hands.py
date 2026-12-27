"""Score-guided complementary soft masks, preserving recording phase and stereo."""
import json,sys,subprocess
from pathlib import Path
import numpy as np
from scipy import signal,ndimage
import soundfile as sf

def registers(ns):
 # Two locally weighted pitch clusters. A weak prior prevents a lone run
 # being split in half when one of the voices rests.
 times=np.array([n['t'] for n in ns])
 pitches=np.array([n['m'] for n in ns])
 low,high=np.percentile(pitches,[20,80])
 centers=[]
 for t in np.unique(times):
  weight=np.exp(-.5*((times-t)/1.8)**2)
  a,b=low,high
  for _ in range(8):
   split=(a+b)/2
   l=weight*(pitches<split);r=weight*(pitches>=split)
   a=(l@pitches+4*low)/(l.sum()+4)
   b=(r@pitches+4*high)/(r.sum()+4)
  centers.append((a+b)/2)
 line=np.interp(times,np.unique(times),centers)
 return [dict(n,h=int(n['m']>=cut)) for n,cut in zip(ns,line)]

def shift_c(temp,path,steps,mods=None):
 if not steps and not mods:
  subprocess.run(['ffmpeg','-v','error','-y','-i',str(temp),'-b:a','192k',str(path.with_suffix('.tmp.mp3'))],check=True)
 elif mods:
  # Modulating songs: shift each section separately (+6 then +5 for First Love) and join.
  pieces=[]
  for i,(start,sec) in enumerate(mods):
   end=mods[i+1][0] if i+1<len(mods) else None
   piece=temp.with_name(f'{temp.stem}-c{i}.wav')
   dur=(end-start) if end is not None else None
   fade=min(.01,(dur or 1)/2)
   af=f'rubberband=pitch={2**(sec/12):.8f}:transients=crisp:pitchq=quality,afade=t=in:d={fade:.3f}'
   if dur is not None:af+=f',afade=t=out:st={max(0,dur-fade):.3f}:d={fade:.3f}'
   args=['ffmpeg','-v','error','-y','-ss',f'{start:.3f}']
   if dur is not None:args+=['-t',f'{dur:.3f}']
   subprocess.run(args+['-i',str(temp),'-af',af,'-ar','44100','-ac','2','-c:a','pcm_s16le',str(piece)],check=True)
   pieces.append(piece)
  cmd=['ffmpeg','-v','error','-y']
  for piece in pieces:cmd+=['-i',str(piece)]
  subprocess.run(cmd+['-filter_complex',''.join(f'[{i}:a]' for i in range(len(pieces)))+f'concat=n={len(pieces)}:v=0:a=1','-b:a','192k',str(path.with_suffix('.tmp.mp3'))],check=True)
  for piece in pieces:piece.unlink(missing_ok=True)
 else:
  subprocess.run(['ffmpeg','-v','error','-y','-i',str(temp),'-af',f'rubberband=pitch={2**(steps/12)}:transients=crisp:pitchq=quality','-b:a','192k',str(path.with_suffix('.tmp.mp3'))],check=True)
 path.with_suffix('.tmp.mp3').replace(path)

def separate(src,score,dest,shift,by_pitch=False,strict=False,mods=None):
 data=json.loads(score.read_text('utf-8-sig'))
 ns=data if isinstance(data,list) else data['notes']
 if by_pitch:
  original=ns;ns=registers(ns)
  print('different from hand assignment',sum(x['h']!=y['h'] for x,y in zip(ns,original)),flush=True)
 assert set(n['h'] for n in ns)=={0,1}
 dest.mkdir(exist_ok=True,parents=True)
 rate=44100
 x=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',src,'-ar',str(rate),'-ac','2','-f','f32le','-']),'<f4').reshape(-1,2)
 size=8192;hop=882
 bins=np.fft.rfftfreq(size,1/rate)
 # Harmonic profiles include small piano string inharmonicity and tuning tolerance.
 profiles={}
 for m in {n['m'] for n in ns}:
  hz=440*2**((m-69)/12)
  line=np.zeros(len(bins),np.float32)
  for h in range(1,min(32,int(16000/hz))+1):
   center=h*hz*(1+.00006*(h*h-1))
   width=7+center*(.009+.00008*h*h)
   lo,hi=bins.searchsorted([center-width*4,center+width*4])
   line[lo:hi]+=np.exp(-.5*((bins[lo:hi]-center)/width)**2)/h**1.27
  profiles[m]=line
 out=np.zeros_like(x)
 if strict:right=np.zeros_like(x)
 chunk=rate*8
 for start in range(0,len(x),chunk):
  lo=max(0,start-rate);hi=min(start+chunk+rate,len(x))
  _,t,z=signal.stft(x[lo:hi].T,rate,nperseg=size,noverlap=size-hop)
  t+=lo/rate
  weights=np.zeros((2,len(bins),len(t)),np.float32)
  activity=np.zeros((2,len(t)),np.float32)
  for n in ns:
   if n['t']>t[-1]+.12 or n['e']<t[0]-1.6:continue
   a,b=t.searchsorted([n['t']-.12,n['e']+1.6])
   dt=t[a:b]-n['t']
   amp=(np.clip(1+dt/.09,0,1)**2*np.exp(-np.maximum(dt,0)*.82-4*np.maximum(t[a:b]-n['e'],0))*(n['vel']/75)**1.45).astype('f')
   weights[n['h'],:,a:b]+=profiles[n['m']][:,None]*amp
   activity[n['h'],a:b]+=amp
  # Assign diffuse energy to the currently active hands. Keep full bandwidth on solo notes.
  total=activity.sum(0)
  prior=(activity[0]+1e-6)/(total+2e-6)
  prior=ndimage.gaussian_filter1d(prior,3)
  floor=.007/(1+bins[:,None]/1300)*(total+.001)
  w=(weights[0]+floor*prior)/(weights.sum(0)+floor)
  w=ndimage.gaussian_filter(w.astype('f'),(.85,1.15))
  length=min(chunk,len(x)-start)
  def render(mask,target):
   _,y=signal.istft(z*mask,rate,nperseg=size,noverlap=size-hop)
   target[start:start+length]=y.T[start-lo:start-lo+length]
  if strict:
   # Reject ambiguous bins and diffuse tails instead of sharing them.
   for h,target in enumerate((out,right)):
    own=weights[h]
    mask=own/(own+3.5*weights[1-h]+.002*(total+.05)/(1+bins[:,None]/1300))
    render(ndimage.gaussian_filter(mask.astype('f'),(.55,.8)),target)
  else:render(w,out)
  if start%(chunk*6)==0:print(dest.name,round(100*start/len(x)),'%',flush=True)
 if not strict:right=x-out
 gain=min(1,.97/max(float(np.max(abs(out))),float(np.max(abs(right))),.01))
 for hand,y in zip(('low','high') if by_pitch else ('left','right'),(out,right)):
  if strict:hand+='-clean'
  temp=dest/(hand+'.wav')
  sf.write(temp,y*gain,rate,subtype='FLOAT')
  for suffix,steps in [('',0),('-c',shift)]:
   path=dest/(hand+suffix+'.mp3')
   shift_c(temp,path,steps,mods if suffix else None)
 print('complete',dest,round(len(x)/rate,3),'gain',gain,flush=True)
if __name__=='__main__':
 mods=None
 if '--mods' in sys.argv:
  i=sys.argv.index('--mods')
  # --mods "0:6,195.177:5": section start (s) and semitone shift for each section of the -c copy
  mods=[tuple(float(v) for v in pair.split(':')) for pair in sys.argv[i+1].split(',')]
  del sys.argv[i:i+2]
 separate(Path(sys.argv[1]),Path(sys.argv[2]),Path(sys.argv[3]),int(sys.argv[4]),'--pitch' in sys.argv,'--clean' in sys.argv,mods)
