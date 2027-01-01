"""Read-only practice audit. Only derived diagnostics and clips under .local-work."""
import argparse
from collections import Counter, defaultdict
import csv
import json
import re
import subprocess
from pathlib import Path

import mido
import numpy as np
import soundfile as sf
from keyevidence import ROOT, WORK, aligned, label

DEST = WORK/'practice-audit'
# Frozen scope of the WorkBuddy handover, not a heuristic based on commit author.
TAKES = """blue-hour debussy-clair-de-lune departures eyes-nose-lips hanamizuki-ac
hanamizuki huohua jinfeng-yulu kiroro-mirai-he kokorozuki littleroot maidens-longing
manman-xihuan-ni seria-gate-new sloboogie sweet-memories wo-ba-wo-zui-zui yukinohana yuna-truth""".split()


def load_charts():
    script = """
    const {audit,checkMedia}=require('./quality.cjs')
    const result={}
    for(const [id,c] of Object.entries(require('./take_catalog.cjs'))){
     const media=(c.practice||c.take.layout?.mode==='band')?checkMedia(id,c):null
     result[id]={notes:c.notes,issues:audit(c),media,title:c.title}
    }
    console.log(JSON.stringify(result))
    """
    charts = json.loads(subprocess.check_output(['node','-e',script],cwd=ROOT))
    first = subprocess.check_output(['node', '-e', "console.log(JSON.stringify(require('./first_practice.cjs')))"],cwd=ROOT)
    charts['first'] = dict(notes=json.loads(first),issues=[],title='First Love')
    for layer, v in json.loads((ROOT/'lilac-layers.json').read_bytes()).items():
        charts['lilac-'+layer] = dict(notes=v['notes'],issues=[],title='Lilac '+layer)
    return charts


def timing(song, source):
    if song in ('first','seria-gate-new') or song.startswith('lilac-'):
        return None
    text = (ROOT/(song.replace('-','_')+'_score.py')).read_text('utf8')
    job = re.search(r"\.local-work/jobs/([a-f0-9]{20})",text)
    if not job:
        raise ValueError('Missing job ID')
    dual = WORK/'jobs'/job[1]/'.local-work'
    if not aligned(source,dual/'small.wav'):
        raise ValueError('Recording and cached transcription differ')
    times = [defaultdict(list),defaultdict(list)]
    for n in json.loads((dual/'small.json').read_bytes())[0]:
        times[0][n['midi']].append(n['start'])
    at = 0.
    for msg in mido.MidiFile(str(dual/'small.mid')):
        at += msg.time
        if msg.type=='note_on' and msg.velocity:
            times[1][msg.note].append(at)
    return times


def levels(x, sr, start, width, notes):
    # Work on both channels to avoid cancellation. Local spectral peaks do
    # not decide note presence. Close notes and sustained harmonics coexist.
    if start < 0:
        return {}
    z = x[round(sr*start):round(sr*(start+width))]
    if len(z)<sr*.055:
        return {}
    fft = 16384
    a = np.linalg.norm(np.fft.rfft(z*np.hanning(len(z))[:,None],fft,axis=0),axis=1)/len(z)
    def peak(m):
        hz = 440*2**((m-69)/12)
        center,delta = hz*fft/sr,max(4,.009*hz)*fft/sr
        region = a[round(center-delta):round(center+delta)+1]
        return round(20*np.log10(max(1e-9,region.max())),1)
    return {n['m']:peak(n['m']) for n in notes}


def check(song, chart, clips):
    layer = song.startswith('lilac-')
    src = WORK/('lilac' if layer else song)/('mix.mp3' if layer else 'piano.mp3' if song=='first' else 'piano.wav')
    data,sr = sf.read(src,dtype='float32',always_2d=True)
    if not np.isfinite(data).all() or np.max(abs(data))<.001:
        raise ValueError('Invalid or silent recording')
    times = timing(song,src)
    issues = chart['issues']
    if chart.get('media') or any(i['level']=='ERROR' for i in issues):
        raise ValueError(chart.get('media') or 'quality.cjs ERROR')
    issues_at = defaultdict(list)
    for i in issues:
        issues_at[i['at']].append(i['code'])
    groups = defaultdict(list)
    for n in chart['notes']:
        if not 0<=n['t']<n['e'] or n['t']>=len(data)/sr:
            raise ValueError('Outside recording at '+str(n['t']))
        groups[n['t']].append(n)
    grid = sorted(groups)
    picks, summary = [], Counter()
    held=[]
    with (DEST/(song+'.csv')).open('w',encoding='utf-8-sig',newline='') as log:
        w = csv.writer(log)
        w.writerow(['bar','sec','midi','name','hand','model_hits_70ms','pre_dB','peak_dB','rise_dB','review'])
        for i,t in enumerate(grid):
            group = sorted(groups[t],key=lambda n:n['m'])
            if song=='first':
                held=[n for n in held if n['touch']>t]+group
                keys=[[n['m'] for n in held if n['h']==h] for h in (0,1)]
                if keys[0] and keys[1] and max(keys[0])>=min(keys[1]):
                    issues_at[t].append('cross')
                for side in keys:
                    if len(side)>=4:
                        issues_at[t].append('dense')
                    if side and max(side)-min(side)>12:
                        issues_at[t].append('span')
            width = min(.20, max(.07,(grid[i+1]-t if i+1<len(grid) else .21)-.01))
            pre = levels(data,sr,t-width-.01,width,group)
            now = levels(data,sr,t+.01,width,group)
            flags = list(issues_at[t])
            if len(group)>=6:
                flags.append('tutti')
            rows=[]
            for n in group:
                m=n['m']
                models='' if times is None else ''.join(c for c,bank in zip('AB',times)
                    if any(abs(t-u)<=.07 for u in bank[m])) or '-'
                rise=round(now[m]-pre[m],1) if m in now and m in pre else None
                rows.append([n.get('bar'),t,m,label(m),n.get('h'),models,pre.get(m),now.get(m),rise])
                if layer or len(group)<2 or m not in now:
                    continue
                other = max(now.values())
                if n['h']==0 and m+12 in now and now[m+12]-now[m]>16 and (times is None or models!='AB'):
                    flags.append('low-octave')
                if n['h']==0 and len(group)>=3 and other-now[m]>18 and rise is not None and rise<4:
                    flags.append('weak-bass')
            if layer and any(n.get('confidence') is not None and n['confidence']<.4 for n in group):
                flags.append('estimate')
            flags=sorted(set(flags))
            summary.update(flags)
            for row in rows:
                w.writerow(row+[' '.join(flags)])
            priority=sum({'low-octave':7,'weak-bass':5,'octave':4,'dense':4,'jump':3,
                          'cross':8,'tutti':3,'estimate':2}.get(f,1) for f in flags)
            picks.append((priority,len(group),t,rows[0][0],flags))
    _,_,t,bar,flags=max(picks,key=lambda p:(p[0],p[1],-p[2]))
    if clips:
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',str(max(0,t-1.1)),
                        '-t','2.6','-i',str(src),'-af','atempo=0.65','-ar','16000','-ac','1',
                        str(DEST/(song+'.wav'))],check=True)
    # No attack means no CSV row. Retain silent-grid issues separately
    # instead of dropping them when aggregating flags by attack.
    for at,codes in issues_at.items():
        if at not in groups:
            summary.update(set(codes))
    return dict(id=song,title=chart['title'],notes=len(chart['notes']),groups=len(grid),
                dual=times is not None,review=dict(summary),issues=issues,focus=[bar,t,flags])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('songs',nargs='*')
    parser.add_argument('--clips',action='store_true')
    args=parser.parse_args()
    charts=load_charts()
    ids=args.songs or TAKES+['first']+[s for s in charts if s.startswith('lilac-')]
    DEST.mkdir(exist_ok=True)
    result=[]
    for i,song in enumerate(ids,1):
        try:
            r=check(song,charts[song],args.clips)
        except Exception as exc:
            r=dict(id=song,error=str(exc))
        print(i,'/',len(ids),song,r.get('error',r.get('focus')),flush=True)
        result.append(r)
    out=DEST/('selected.json' if args.songs else 'summary.json')
    out.write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding='utf8')
    print(out,flush=True)
    for r in result:
        if 'error' not in r:
            missing=[i['bar'] for i in r['issues'] if i['code']=='empty']
            if missing:
                print(r['id'],'no attack in bars',missing,flush=True)
    if any('error' in r for r in result):
        raise SystemExit(1)


if __name__=='__main__':
    main()
