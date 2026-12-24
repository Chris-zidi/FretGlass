"""Verify the approved local recording and replay its cached model outputs."""
from pathlib import Path
import hashlib,json,subprocess,sys,tempfile,shutil
manifest=json.loads(Path('small-baseline.json').read_text())
base=Path('.local-work/baselines/small-v1')
def check(p,expected):
 if not p.exists() or hashlib.sha256(p.read_bytes()).hexdigest()!=expected:
  raise ValueError(f'Baseline mismatch: {p}')
for name,digest in manifest['files'].items():
 check(base/name,digest)
 if name.startswith('.local-work/') or name.startswith(('small','Small Happiness')):
  check(Path(name),digest)
with tempfile.TemporaryDirectory(dir='.local-work') as tmp:
 path=Path(tmp).resolve()
 (path/'.local-work').mkdir()
 for n in ['small.json','small.mid']:
  shutil.copyfile(base/'.local-work'/n,path/'.local-work'/n)
 for flags in [[],['--practice']]:
  subprocess.run([sys.executable,'-X','utf8',Path('arrange.py').resolve(),*flags],cwd=path,check=True)
 for n in ['small.json','Small Happiness.mid','Small Happiness.musicxml']:
  check(path/n,manifest['files'][n])
 check(path/'practice.json',manifest['files']['small.json'])
 check(path/'Practice.mid',manifest['files']['Small Happiness.mid'])
print('OK: snapshot, live sources, rebuilt notes, MIDI, MusicXML and reusable dual pipeline')
