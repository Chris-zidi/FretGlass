"""Local FretGlass job runner. One cache per source, edit and language."""
import argparse, hashlib, json, os, subprocess, sys
from pathlib import Path

root=Path(os.getenv('FRETGLASS_ROOT',r'D:\项目库\1. Tool\FretGlass'))
trainer=root.parent/'hotel-california-chord-trainer'/'backend'
py=trainer/'.venv/Scripts/python.exe'
audio=root/'.local-work/audio/Scripts/python.exe'
if sys.argv[1:2]==['inherit']:
 sys.exit(subprocess.call([audio,'-B','-X','utf8',root/'inheritcheck.py',*sys.argv[2:]],cwd=root))
if sys.argv[1:2]==['quality']:
 sys.exit(subprocess.call(['node',root/'quality.cjs',*sys.argv[2:]],cwd=root))
if sys.argv[1:2]==['evidence']:
 sys.exit(subprocess.call([audio,'-B','-X','utf8',root/'keyevidence.py',*sys.argv[2:]],cwd=root))
if sys.argv[1:2]==['take']:
 cmd=[audio,'-B','-X','utf8',root/'practice_take.py',*sys.argv[2:]]
 sys.exit(subprocess.call(cmd,cwd=root))
parser=argparse.ArgumentParser()
parser.add_argument('task',choices=['take','quality','evidence','inherit','preflight','golden','dual','compare','layers','board','grips','outside','redcheck','stagecheck','ensemble','inspect','piano','guitar','lesson','build','check','wave'])
parser.add_argument('source',nargs='?')
parser.add_argument('--start',type=float,default=0)
parser.add_argument('--duration',type=float)
parser.add_argument('--lang')
parser.add_argument('--brief',action='store_true',help='Keep heavy command logs local and print a short result')
args=parser.parse_args()
task=args.task
def run(*cmd,cwd=root):
 name=Path(cmd[1] if cmd[0]=='node' else cmd[0]).name
 if not args.brief or task not in ('golden','stagecheck','build','check','guitar','piano','dual','lesson','ensemble'):
  print('>',name,flush=True)
  subprocess.run(cmd,cwd=cwd,check=True)
  return
 logdir=root/'.local-work'/'checks'
 logdir.mkdir(exist_ok=True,parents=True)
 log=logdir/f'{task}-{name}.log'
 print('>',name,log,flush=True)
 with log.open('wb') as stream:
  result=subprocess.run(cmd,cwd=cwd,stdout=stream,stderr=subprocess.STDOUT)
 if result.returncode:
  with log.open('rb') as stream:
   stream.seek(max(0,log.stat().st_size-1200))
   print(stream.read().decode('utf8',errors='replace'))
  result.check_returncode()
 print(name,'OK',flush=True)
if task=='golden':
 run(audio,'-X','utf8',root/'golden.py')
 run('node','reachcheck.cjs','--golden')
 run('node','barcheck.cjs')
 run('node','notationcheck.cjs')
 sys.exit()
if task=='redcheck':
 source=Path(args.source).resolve(strict=True) if args.source else None
 run(audio,'-X','utf8',root/'redcheck.py',*([source] if source else []))
 sys.exit()
if task=='outside':
 if args.source:parser.error('outside verifies Luft P1 only. For a new song start with grips <config.json>.')
 run(audio,'-B','-X','utf8',root/'luft_outside.py','--check')
 run(audio,'-B','-X','utf8',root/'griphear.py')
 run('node','outsidecheck.cjs','--table')
 sys.exit()
if task=='grips':
 if args.source:
  run('node','gripaudit.cjs',Path(args.source).resolve(strict=True))
 else:
  run('node','gripaudit.cjs')
  run('node','gripcheck.cjs')
 sys.exit()
if task=='board':
 source=Path(args.source).resolve(strict=True) if args.source else None
 if source and source.suffix.lower() not in ('.gp','.gp3','.gp4','.gp5','.gpx','.mid','.midi','.xml','.musicxml','.mxl'):
  parser.error('board expects a score. Use guitar first for audio/video.')
 run('node','guitarcheck.cjs',*([source] if source else []))
 sys.exit()
if task=='stagecheck':
 for cmd in [('auditcheck.cjs',),('bandcheck.cjs',),('guitarcheck.cjs',),('reachcheck.cjs','--lilac')]:
  run('node',*cmd)
 sys.exit()
if task in ('build','check','wave'):
 run('node','build.cjs')
 if task=='check':
  for name in ['coursecheck','reachcheck','guitarcheck','barcheck','motioncheck']:
   run('node',name+'.cjs')
 if task=='wave':
  run('node','wavecheck.cjs')
  run(audio,'-X','utf8','verify.py')
 sys.exit()
if not args.source:parser.error('source required')
if task=='preflight':
 source=Path(args.source).resolve(strict=True)
 report=root/'.local-work'/('preflight-'+hashlib.sha256(source.read_bytes()).hexdigest()[:12]+'.json')
 run('node','preflight.cjs',source,report)
 sys.exit()
if task in ('compare','layers'):
 run(audio,'-X','utf8',Path(__file__).with_name('review.py').resolve(),task,Path(args.source).resolve(strict=True))
 sys.exit()
src=args.source
url=src.startswith(('https://','http://'))
if not url:
 src=Path(src).resolve(strict=True)
if args.start==0:args.start=0
key=str(src) if url else str((src,src.stat().st_size,src.stat().st_mtime_ns))
def folder(key):
 path=root/'.local-work/jobs'/hashlib.sha256(key.encode()).hexdigest()[:20]
 path.mkdir(parents=True,exist_ok=True)
 return path
if url:
 path=folder(key)
 src=path/'source.mp4'
 if not src.exists():
  run('yt-dlp','--no-playlist','-f','b[ext=mp4]/bv*+ba/b','--remux-video','mp4','-o','source.%(ext)s',args.source,cwd=path)
 if not src.exists():raise FileNotFoundError(src)
if task=='inspect':
 run('ffprobe','-v','error','-show_entries','format=duration:stream=codec_name,width,height,sample_rate',src)
 sys.exit()
if task=='ensemble':
 receipt=folder(str((key,args.start,args.duration,'ensemble',1)))/'result.txt'
 if receipt.exists():
  path=Path(receipt.read_text(encoding='utf8'))
  if all((path/name).is_file() for name in ('analysis.json','Piano.mid','mix.mp3','piano.mp3','other.mp3','guitar.mp3')):
   print('Cached',path)
   sys.exit()
 def process(mode,source,options):
  result=subprocess.check_output([sys.executable,'-X','utf8',__file__,mode,str(source),*options],cwd=root,encoding='utf8',errors='replace')
  return Path(result.strip().splitlines()[-1].removeprefix('Cached ')).parent/'.local-work'
 opts=(['--start',str(args.start)] if args.start else [])+(['--duration',str(args.duration)] if args.duration else [])
 print('1/3 Demucs + Basic Pitch + BTC',flush=True)
 stems=process('guitar',src,opts)
 print('2/3 Piano mix',flush=True)
 mix=process('piano',src,opts)
 print('3/3 Piano stem',flush=True)
 piano=process('piano',next(stems.glob('*Piano*.wav')),[])
 run(audio,'-X','utf8',root/'ensemble.py',stems,mix,piano)
 receipt.write_text(str(stems.parent/'ensemble'),encoding='utf8')
 sys.exit()
job=folder(str((key,args.start,args.duration,args.lang,task,2)))
w=job/'.local-work'
w.mkdir(exist_ok=True)
print('Output',job,flush=True)
out=job/('speech.txt' if task=='lesson' else 'Practice.mid')
if task=='dual':
 # Use the same primary predictions as piano; Transkun only runs once per clip.
 primary=folder(str((key,args.start,args.duration,args.lang,'piano',2)))/'.local-work'
 if not (primary/'small.json').exists():
  opts=['--start',str(args.start)]+(['--duration',str(args.duration)] if args.duration else [])
  if args.lang:opts+=['--lang',args.lang]
  run(sys.executable,'-X','utf8',Path(__file__).resolve(),'piano',src,*opts)
 import shutil
 shutil.copyfile(primary/'small.json',w/'small.json')
 if not (w/'small.mid').exists():
  extract_cmd=['ffmpeg','-v','error','-y','-ss',str(args.start),'-i',src]
  if args.duration:extract_cmd+=['-t',str(args.duration)]
  run(*extract_cmd,'-vn','-ac','1','-ar','44100',w/'small.wav')
  tk=trainer.parent/'ai_transcription_lab/envs/transkun-venv/Scripts/transkun.exe'
  run(tk,w/'small.wav',w/'pending.mid','--device',os.getenv('FRETGLASS_DEVICE','cuda'))
  (w/'pending.mid').replace(w/'small.mid')
 run(audio,'-X','utf8',root/'arrange.py','--practice',cwd=job)
 print(job/'practice.json')
 sys.exit()
if out.exists() and out.stat().st_size:
 print('Cached',out)
 sys.exit()
def extract(dest,*opts):
 tmp=dest.with_name('new'+dest.suffix)
 run('ffmpeg','-v','error','-y','-ss',str(args.start),'-i',src,*(['-t',str(args.duration)] if args.duration else []),'-vn',*opts,tmp)
 tmp.replace(dest)
if task=='lesson':
 extract(w/'talk.wav','-ar','16000','-ac','1')
 run(sys.executable,'-X','utf8',root/'lesson_speech.py',w/'talk.wav',job/'speech.tmp',*([args.lang] if args.lang else []))
 (job/'speech.tmp').replace(out)
else:
 os.environ['PYTHONPATH']=str(trainer)
 if task=='guitar':
  extract(w/'mix.wav','-ar','44100','-ac','2')
  import shutil
  shutil.copyfile(root/'trainer.py',job/'trainer.py')
  run(py,'-X','utf8','trainer.py',cwd=job)
  import wave
  with wave.open(str(w/'mix.wav')) as f:duration=f.getnframes()/f.getframerate()
  if duration>10:run(py,'-X','utf8','trainer.py','btc',cwd=job)
  else:print('BTC skipped: clip <=10s')
 else:
  extract(w/'small.m4a','-c:a','aac','-b:a','192k')
  run(py,'-X','utf8',root/'transcribe_piano.py',cwd=job)
 run(audio,'-X','utf8','-c',"""
import json,pretty_midi as pm,sys
guitar=sys.argv[1]=='guitar'
a=json.load(open('.local-work/'+('bp' if guitar else 'small')+'.json'))
notes=a['notes'] if guitar else a[0]
if not notes:raise ValueError('No notes detected')
m=pm.PrettyMIDI()
track=pm.Instrument(29 if guitar else 0)
for n in notes:
 if n['dur']>0:track.notes.append(pm.Note(max(1,min(127,int(n['vel']))),int(n['midi']),n['start'],n['start']+n['dur']))
m.instruments.append(track)
m.write('Practice.tmp')
print('notes',len(track.notes))
""",task,cwd=job)
 (job/'Practice.tmp').replace(out)
print(out)

