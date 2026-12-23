import sys,subprocess,json,numpy as np
# Calibration specific to the 1280x720 overlay in BV1LL4y1T7xn.
src=sys.argv[1]
p=subprocess.Popen(['ffmpeg','-v','error','-i',src,'-vf','fps=15,scale=1280:720,crop=1280:88:0:432','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE)
keys=[]
for i in range(46):
 m=21+12*(i//7)+[0,2,3,5,7,8,10][i%7]
 keys.append((m,round(13+27.5*i),74))
 if i%7 in [0,2,3,5,6]:
  keys.append((m+1,round(27.5*i+[29,0,77-55,110-82.5,0,158-137.5,190-165][i%7]),10))
notes=[];live={};j=0
while True:
 raw=p.stdout.read(1280*88*3)
 if not raw:break
 data=np.frombuffer(raw,np.uint8).reshape(88,1280,3)
 for m,x,y in keys:
  r,g,b=map(int,data[y,x])
  if r>130 and r>1.7*g and r>1.7*b:live.setdefault(m,j)
  elif m in live:
   a=live.pop(m)
   if j-a>=2:notes.append([round(a/15,3),round(j/15,3),m])
 j+=1
assert p.wait()==0
json.dump(sorted(notes),open(sys.argv[2],'w'))
