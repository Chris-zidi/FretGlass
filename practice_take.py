"""Make and test a local piano lesson from a written score and a separate performance."""
from pathlib import Path
import argparse
import hashlib
import os
import re
import subprocess

from take_align import ROOT, WORK, read, write, build, tune_shift, match_nearby

AMT=ROOT.parent/'hotel-california-chord-trainer/backend/.venv/Scripts/python.exe'
AUDIO=WORK/'audio/Scripts/python.exe'

def run(folder,*cmd):
    log=folder/'practice.log'
    with log.open('ab') as f:
        r=subprocess.run(cmd,cwd=ROOT,stdout=f,stderr=subprocess.STDOUT,
                         env={**os.environ,'PYTHONIOENCODING':'utf-8'})
    if r.returncode:
        print(log.read_text('utf8',errors='replace')[-800:])
        raise SystemExit(f'Failed at {Path(cmd[0]).name}. See {log}')

def recipe_for(args,folder):
    preset=ROOT/'recipes'/(args.job+'.json')
    config=folder/'recipe.json'
    if (preset.exists() or config.exists()) and any([args.audio,args.score,args.key,args.title]):
        raise SystemExit('Already configured. Retry with just the ID. For new sources or key choose a new ID.')
    if preset.exists():
        return read(preset)
    if args.audio or args.score:
        from take_reference import normalize, suggestions
        if not (args.audio and args.score):
            raise SystemExit('Give both --score and --audio for the first run')
        source=args.audio.resolve(strict=True)
        score=normalize(args.score.resolve(strict=True),args.key)
        dest=folder/'score.json'
        title=args.title or args.job
        blocks=[[b['bar'],'乐句练习','先练左手低音，再唱最高音。确认重拍后合手，检查换和弦的落点。']
                for b in score['bars'][::8]]
        config_data=dict(group=args.job,title=title,label=title,score=str(dest),chords=suggestions(score),lessons=blocks,
                         takes=[dict(id=args.job,source=str(source),performer='本机录音',
                                     sha256=hashlib.sha256(source.read_bytes()).hexdigest())])
        write(dest,score)
        write(config,config_data)
    if not config.exists():raise SystemExit('Supply --audio FILE --score FILE, or an existing job ID')
    return read(config)

def validate_inputs(recipe):
    for take in recipe['takes']:
        path=ROOT/take['source']
        if not path.exists():raise SystemExit(f'Missing local recording: {path}')
        if take.get('sha256') and hashlib.sha256(path.read_bytes()).hexdigest()!=take['sha256']:
            raise SystemExit('Recording changed. Check the edition and use a different ID.')
    if recipe['group']=='satie':
        if not (ROOT/recipe['score']).exists():run(WORK/'satie',AUDIO,'-B','satie_public.py')
        if not (ROOT/recipe['hands']).exists():run(WORK/'satie',AUDIO,'-B','satie_reference.py')

def review_clips(name):
    """Small listening queue. Machine disagreements are questions, never automatic edits."""
    folder=WORK/name
    report=read(folder/'take-review.json')
    out=folder/'review-clips'
    out.mkdir(exist_ok=True)
    from take_review import spectrum_report
    levels=spectrum_report(folder,report)
    labels={(item['bar'],item['sec'],item['m']):item['decision'] for item in report['reviewedKeys']}
    queue=[(bar,t,m,labels.get((bar,t,m),'unconfirmed')) for bar,t,m in report['missing']]
    poet=folder/'poet-review.json'
    if poet.exists() and poet.stat().st_mtime >= (folder/'piano.wav').stat().st_mtime:
        estimates=read(poet)['notes']
        for t,m in report['extraCandidates']:
            if match_nearby(estimates,m,t):
                nearest=min(report['groups'],key=lambda g:abs(g['sec']-t))
                queue.append((nearest['bar'],t,m,'extra'))
    index=['file | nearest bar | recording seconds | MIDI | reason | onset in slowed clip (approx seconds)']
    for i,(bar,t,m,reason) in enumerate(queue,1):
        start=max(0,t-1.25)
        file=f'{i:03}-bar{bar}-{reason}-{m}.wav'
        index.append(f'{file} | {bar} | {t:.3f} | {m} | {reason} | {(t-start)/.65:.2f}')
        if i<=12:
            run(folder,'ffmpeg','-nostdin','-v','error','-y','-ss',str(start),'-t','2.8',
                '-i',folder/'piano.wav','-af','atempo=0.65','-ar','24000','-ac','1',out/file)
    (out/'index.txt').write_text('\n'.join(index)+'\n',encoding='utf8')
    print('Fundamental levels (including partials):',len(levels),out/'levels.json')
    print(f'0.65x clips: {min(len(queue),12)}/{len(queue)} (first 12 only).',out/'index.txt',flush=True)

def process(args):
    if not re.fullmatch('[a-z][a-z0-9-]{1,48}',args.job):
        raise SystemExit('Use 2–49 lowercase letters, numbers or dashes, starting with a letter')
    if args.job in {'constructor','prototype','con','nul','prn','aux'} or re.fullmatch(r'(com|lpt)[0-9]',args.job):
        raise SystemExit('Reserved ID. Choose another ID.')
    folder=WORK/args.job
    if not (ROOT/'recipes'/(args.job+'.json')).exists() and not (folder/'recipe.json').exists():
        if folder.exists() or (ROOT/(args.job+'.json')).exists() or (ROOT/'takes'/(args.job+'.json')).exists():
            raise SystemExit('Choose a new ID. The existing song will not be overwritten.')
    if not (ROOT/'recipes'/(args.job+'.json')).exists() and not (folder/'recipe.json').exists() and (args.check or args.publish):
        raise SystemExit('Run a draft first with --score and --audio. Review before publishing.')
    total=5 if args.publish or args.check else 3
    print(f'[1/{total}] Score, repeats and recording identity',flush=True)
    recipe=recipe_for(args,folder)
    folder.mkdir(parents=True,exist_ok=True)
    if recipe['group']!=args.job or not any(t['id']==args.job for t in recipe['takes']):
        raise SystemExit('Recipe must contain a main take with the same ID as its group.')
    for take in recipe['takes']:
        if not re.fullmatch('[a-z][a-z0-9-]{1,48}',take['id']):raise SystemExit('Invalid take ID')
    validate_inputs(recipe)
    if args.frames:
        from take_review import verify_hands
        verify_hands(recipe)
    ref=read(ROOT/recipe['score'])
    if len(recipe['chords'])!=len(ref['bars']):raise SystemExit('One chord entry per bar required')
    print(f'[2/{total}] Separate clocks, piano audio and model evidence',flush=True)
    charts={}
    for take in recipe['takes']:
        name=take['id']
        if name=='satie':
            if not all((folder/f).exists() for f in ['amt.json','piano.wav','piano-c.mp3','performance.m4a']):
                run(folder,AMT,'-B','satie_audio.py')
        else:
            run(folder,AMT,'-B','take_audio.py',name,ROOT/take['source'],str(tune_shift(ref['tonic'])))
        if (WORK/'models/pianopoet/pianopoet.safetensors').exists():
            run(folder,AMT,'-B','poet_review.py',name)
    print(f'[3/{total}] Align attacks, check hand assignment, write the review list',flush=True)
    for take in recipe['takes']:
        name=take['id']
        chart=build(recipe,take)
        write(WORK/name/'practice.json',chart)
        charts[name]=chart
        run(folder,'node','preflight.cjs',WORK/name/'practice.json',WORK/name/'texture.json')
        print('Practice cues:',WORK/name/'texture.json',flush=True)
        if args.clips:review_clips(name)
        if args.check:
            path=ROOT/'takes'/(name+'.json')
            if not path.exists() or read(path)!=chart:
                raise SystemExit(f'{name} differs from the published score. Compare the local practice.json first.')
            print('Reproduced',name,hashlib.sha256(path.read_bytes()).hexdigest()[:16])
    if not args.publish and not args.check:
        print('Draft ready. Review the reports above. No website changes. Next: take',args.job,'--publish')
        return
    ids=list(charts)
    if args.publish:
        print('[4/5] Practice charts, hand stems and web build',flush=True)
        for name,chart in charts.items():write(ROOT/'takes'/(name+'.json'),chart)
        run(folder,AUDIO,'-B','classical_stems.py',*ids)
        run(folder,'node','build.cjs')
    else:
        print('[4/5] Exact match to all published data. No rebuild.',flush=True)
    print('[5/5] Testing real recording, hand stems, C practice, bar position and reload',flush=True)
    run(folder,'node','livecheck.cjs',*ids)
    run(folder,'node','cursorcheck.cjs',*ids)
    if args.job=='satie':run(folder,'node','takecheck.cjs')
    print('PASS',*('http://127.0.0.1:48631/?song='+name for name in ids),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('job')
    parser.add_argument('--audio',type=Path)
    parser.add_argument('--score',type=Path)
    parser.add_argument('--title')
    parser.add_argument('--key',help='Movable do, e.g. D or Bb')
    parser.add_argument('--frames',action='store_true',help='Review hand disagreements from a calibrated reference video.')
    parser.add_argument('--clips',action='store_true',help='Make up to 12 local 0.65x WAVs for doubtful notes.')
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--publish',action='store_true',help='Build the local player. Does not upload or push.')
    mode.add_argument('--check',action='store_true',help='Compare the generated chart and verify the running player.')
    process(parser.parse_args())
