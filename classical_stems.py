"""Render local practice tracks for the full performances, using their own timelines."""
import argparse
import json
import subprocess
from pathlib import Path
from split_hands import separate, shift_c

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work'
TRANSPOSE = {'moonlight':-1, 'chopin-full':-3, 'bach':-2, 'genshin':-2, 'date':0, 'luft':4}


def render(song, force=False):
    src = WORK / song / ('isolated.wav' if song=='date' else 'piano.wav')
    path = ROOT / (song+'.json' if song in ('bach','genshin','date','luft') else song+'-live.json')
    take=ROOT/'takes'/(song+'.json')
    if song=='first':
        # Match the same practice layout as score.js, including the modulation.
        src = WORK / 'first-viz' / 'first.m4a'
        raw = ROOT / 'first.json'
        layout = WORK / 'first' / 'practice-layout.json'
        payload = subprocess.check_output(['node','-e',
            "process.stdout.write(JSON.stringify(require('./first_practice.cjs')))"],cwd=ROOT)
        if not layout.exists() or layout.read_bytes()!=payload:
            layout.write_bytes(payload)
        for pitch in (False, True):
            for clean in (False, True):
                separate(src, raw if pitch else layout, WORK/'hands'/song,
                         6, pitch, clean, [(0,6),(195.177,5)])
        return
    if take.exists():
        path=take
        tonic=json.loads(path.read_bytes())['tonic']
        shift=-tonic if tonic<=6 else 12-tonic
    else:
        shift=TRANSPOSE[song]
    dest = WORK / 'hands' / song
    mods = None
    if song=='luft':
        starts=json.loads(path.read_bytes())['starts']
        mods=[(0,4),(starts[36],2),(starts[45],4)]
        shifted=src.with_name('piano-c.mp3')
        if force or not shifted.exists() or shifted.stat().st_mtime<max(src.stat().st_mtime,path.stat().st_mtime):
            shift_c(src,shifted,4,mods)
    raw = path
    if take.exists():
        subprocess.run(['node', str(ROOT/'playable.cjs'), song], check=True, cwd=ROOT)
    for pitch in (False, True):
        # A pitch split describes the recording. Hand masks follow the practice arrangement.
        path = raw if pitch or not take.exists() else WORK/song/'practice-layout.json'
        for strict in (False, True):
            sides = ('low','high') if pitch else ('left','right')
            suffix = '-clean' if strict else ''
            files = [dest/(side+suffix+key+'.mp3') for key in ('','-c') for side in sides]
            if not force and all(f.exists() and f.stat().st_mtime>max(src.stat().st_mtime,path.stat().st_mtime)
                                 for f in files):
                continue
            separate(src,path,dest,shift,pitch,strict,mods)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('songs',nargs='*',default=list(TRANSPOSE))
    parser.add_argument('--force',action='store_true')
    args=parser.parse_args()
    for item in args.songs:
        render(item,args.force)
