from pathlib import Path
import sys, json, subprocess, glob
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/'hotel-california-chord-trainer'/'backend'))
work=root/'.local-work'
src=next(Path('D:/Desktop').glob('*5fd30eb8.wav'),None)
clip=work/'mix.wav'
if not clip.exists():
 subprocess.run(['ffmpeg','-v','error','-ss','156' if src else '0','-i',str(src or root/'red-swan.mp3'),'-t','29','-ar','44100',str(clip)],check=True)
if 'btc' in sys.argv:
 import btc_infer
 events=btc_infer.recognize(str(clip))
 (work/'btc.json').write_text(json.dumps(events,default=float))
else:
 from audio_separator.separator import Separator
 import melody
 guitar=work/'lead.wav'
 if not guitar.exists():
  sep=Separator(output_dir=str(work),output_format='WAV')
  sep.load_model(model_filename='htdemucs_6s.yaml')
  files=sep.separate(str(clip))
  lead=next(work/Path(f).name for f in files if 'guitar' in f.lower())
  lead.replace(guitar)
 notes=melody.transcribe(str(guitar),'guitar')
 (work/'bp.json').write_text(json.dumps(notes))
 print(notes['count'])

