"""Refresh Small Happiness chord evidence using the installed trainer backend."""
from pathlib import Path
import hashlib,json,sys,wave

root=Path(__file__).resolve().parent
backend=root.parent/'hotel-california-chord-trainer'/'backend'
sys.path.insert(0,str(backend))
import btc_infer
audio=root/'.local-work/small.wav'
model=backend/'btc/test/btc_model_large_voca.pt'
with wave.open(str(audio)) as wav:
    duration=wav.getnframes()/wav.getframerate()
segments=[[round(a,3),round(min(b,duration),3),name]
          for a,b,name in btc_infer.recognize(str(audio)) if a<duration]
assert segments and len(btc_infer._idx2chord)==170
data=dict(model=model.name,sha256=hashlib.sha256(model.read_bytes()).hexdigest(),segments=segments)
(root/'small-chords.json').write_text(json.dumps(data,ensure_ascii=True,indent=1))
print(len(segments),segments[:16],sorted({s[2].split(':')[-1] for s in segments}))
