import numpy as np,subprocess,re,json
x=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i','red-swan.mp3','-ar','12000','-f','f32le','-']),'<f4').reshape(-1,2)
def spectrum(size,step,n):
 a=np.pad(x,((size//2,size//2),(0,0)))
 for i in range(0,len(x),step):
  z=np.fft.rfft(a[i:i+size]*np.hanning(size)[:,None],n,axis=0)
  yield np.maximum(abs(z.mean(1))-.45*abs(z[:,0]-z[:,1]),0)
def bins(m,n):return np.rint(440*2**((m-69)/12)*n/12000).astype(int)
p=np.array(list(spectrum(1080,120,4096)))
mids=np.arange(72,87)
h=np.arange(1,5)
freq=440*2**((mids[:,None]-69)/12)*h
z=np.stack([p[:,np.rint(freq*r*4096/12000).astype(int)] for r in [.985,1,1.015]]).max(0)
strength=np.log1p(z).mean(2)

# Compare pitch-specific harmonic energy immediately before and after a candidate.
notes=re.findall(r'\[(1\d\d\.\d+),(\d+)\]',open('solo.js',encoding='utf-8-sig').read())
times=[round((float(t)-156)*100) for t,_ in notes]
out=[]
for i,(_,pitch) in enumerate(notes):
    at=times[i]
    lo=max(at-24,(times[i-1]+at)//2+4 if i else 48)
    hi=min(at+25,(times[i+1]+at)//2-4 if i+1<len(times) else 2890)
    energy=strength[:,int(pitch)-72]
    def confidence(j):
        return energy[j+1:j+8].mean()-energy[j-7:j].mean()-.012*abs(at-j)
    best=max(range(lo,hi+1),key=confidence)
    out.append(best if confidence(best)>.28 else at)
print(len(out),sum(a!=b for a,b in zip(times,out)),list(zip(times,out)))
open('timing.json','w').write(json.dumps([j/100 for j in out]))
