import json,sys,subprocess,numpy as np
from pathlib import Path
sys.path.insert(0,str(Path.cwd().parent/'hotel-california-chord-trainer'/'backend'))
import piano_amt
x=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i','.local-work/small.m4a','-f','f32le','-ar','16000','-ac','1','-']),'<f4').copy()
n,p=piano_amt.transcribe_audio(x)
Path('.local-work/small.json').write_text(json.dumps([n,p]))
print(len(n),len(p))
