"""Bind a normalized piano score to one real performance. No source times from other videos."""
from pathlib import Path
import json
import re

import numpy as np
import soundfile as sf
from classical_recording import match

ROOT=Path(__file__).resolve().parent
WORK=ROOT/'.local-work'

def read(path):
    return json.loads(path.read_bytes())

def write(path, obj):
    data=(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    if path.exists() and path.read_bytes()==data:
        return
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix('.tmp')
    tmp.write_bytes(data)
    tmp.replace(path)

def prepare_score(recipe,take):
    score=read(ROOT/recipe['score'])
    lookup={(n['bar'],n['beat'],n['m']):n for n in score['notes']}
    if recipe.get('hands'):
        fingering=read(ROOT/recipe['hands'])
        if len(lookup)!=len(fingering) or len(lookup)!=len(score['notes']):
            raise ValueError('Incomplete reference or duplicate key. Check repeats before applying hand assignments.')
        for f in fingering:
            n=lookup.pop((f['bar'],f['beat'],f['m']))
            n.update(h=f['h'],suggested=f['finger'])
    for bar,beat,old,new,hand,digit in take.get('variants',[]):
        n=next(n for n in score['notes'] if (n['bar'],n['beat'],n['m'])==(bar,beat,old))
        n.update(m=new,h=hand,suggested=digit)
        n.pop('spell',None)
    score['notes'].sort(key=lambda n:(n['q'],n['m']))
    for n in score['notes']:
        n['t']=n['q']
    return score

def tune_shift(tonic):
    return -tonic if tonic<=6 else 12-tonic

def match_nearby(take,pitch,sec):
    return min((e for e in take if e['midi']==pitch and abs(e['start']-sec)<=.08),
               default=None,key=lambda e:abs(e['start']-sec))

def apply_review(notes, report, doubts, decisions):
    """Keep the reference clock and raw model misses, adjust only this performance."""
    raw = {tuple(x) for x in doubts}
    by_key = {(n['bar'], n['beat'], n['m']): n for n in notes}
    clock = {g['t']: g['sec'] for g in report}
    resolved, skipped, seen = set(), set(), set()
    for item in decisions:
        pos = item['bar'], item['beat'], item['m']
        choice = item['decision']
        if pos in seen or pos not in by_key or not item.get('reason'):
            raise ValueError(('Inconsistent review key', pos))
        seen.add(pos)
        q = by_key[pos]['q']
        when = clock[q]
        target = (item['bar'], when, item['m'])
        if target not in raw or abs(when-item['sec']) > .03:
            raise ValueError(('Review no longer matches this take. Recheck the audio.', pos))
        if choice not in ('keep', 'omit', 'open'):
            raise ValueError(('Invalid review decision', choice))
        if choice != 'open':
            resolved.add(target)
        if choice == 'omit':
            skipped.add(pos)
    played = [n for n in notes if (n['bar'], n['beat'], n['m']) not in skipped]
    if {n['q'] for n in played} != set(clock):
        raise ValueError('Whole attack removed. Recheck measure alignment first.')
    return played, [d for d in doubts if tuple(d) not in resolved]


def build(recipe,take):
    name=take['id']
    if not re.fullmatch('[a-z][a-z0-9-]+',name):
        raise ValueError('Invalid take ID')
    folder=WORK/name
    score=prepare_score(recipe,take)
    notes=score['notes']
    duration=round(sf.info(folder/'piano.wav').duration,3)
    raw=read(folder/'amt.json')
    observed,pedals=raw if isinstance(raw,list) else (raw['notes'],raw['pedals'])
    aux=folder/'poet-review.json'
    secondary=read(aux)['notes'] if aux.exists() and aux.stat().st_mtime>= (folder/'piano.wav').stat().st_mtime else []
    if len({n['q'] for n in notes})<2 or len({n['start'] for n in observed})<2:
        raise ValueError('Need at least two separate attacks in both the score and the recording')
    try:
        report=match(score,dict(notes=observed))
    except AssertionError as exc:
        raise ValueError('Could not match the opening and ending. Check recording, key and repeats.') from exc
    first,last=report[0],report[-1]
    if first['t']!=0:
        raise ValueError('Check lead-in rests or pickup measures first.')
    # Preserve the natural release separately from the end of the recording.
    tails=[e['start']+e['dur'] for e in observed if e['midi'] in last['chord'] and abs(e['start']-last['sec'])<.14]
    release=min(duration,max([last['sec']+.25]+tails))
    q=[r['t'] for r in report]+[score['durationQ']]
    seconds=[r['sec'] for r in report]+[release]
    def clock(beat):
        return round(float(np.interp(beat,q,seconds)),3)
    # Delayed individual chord tones are kept as a group, but the audio evidence
    # for each key remains available in the local report.
    doubts=[]
    unseen=[]
    residuals=[]
    for r in report:
        r['gaps']=[]
        for m in r['chord']:
            a=match_nearby(observed,m,r['sec'])
            b=match_nearby(secondary,m,r['sec'])
            if a or b:
                residuals.append(abs((a or b)['start']-r['sec']))
            if not a:
                r['gaps'].append(dict(m=m,confirmedByPoet=bool(b)))
                if not b:
                    doubts.append([r['bar'],r['sec'],m])
        if not r['found']:
            unseen.append(r['bar'])
    extras=[(n['start'],n['midi']) for n in observed
            if not any(abs(r['sec']-n['start'])<=.08 and n['midi'] in r['chord'] for r in report)]
    # Do not move a note from one performance to another to improve the counts.
    audit=dict(source=name,seconds=duration,groupCount=len(report),attacks=len(notes),missing=doubts,
               medianMs=round(float(np.median(residuals))*1000,2) if residuals else None,
               groupsWithoutAMT=sorted(set(unseen)),extraCandidates=extras,groups=report)
    decisions=take.get('reviewedKeys',[])
    played,pending=apply_review(notes,report,doubts,decisions)
    audit.update(reviewedKeys=decisions,pending=pending,playedKeys=len(played))
    write(folder/'take-review.json',audit)
    print(name,len(played),'keys',len(report),'groups',len(pending),'pending',pending[:6],
          'extra AMT candidates',len(extras),'see',folder/'take-review.json',flush=True)
    if len(unseen)>.1*len(report) or len(doubts)>.18*len(notes):
        raise ValueError('Too many unpaired positions. Check key, version, tempo and repeats first.')
    notes=played
    if set(n['h'] for n in notes)!={0,1}:
        raise ValueError('Both hands must be assigned for split practice.')
    rendered=[]
    # A held bass voice in the score often remains audible through the pedal
    # after the hand has moved. Cap physical contact before jumps and re-strikes.
    follow={}
    for n in reversed(notes):
        m,h,beat=n['m'],n['h'],n['q']
        t=clock(beat)
        e=min(clock(beat+n.get('playBeats',n['beats'])),follow.get(m,duration))
        if not 0<=t<e<=duration or not 21<=m+tune_shift(score['tonic'])<=108:
            raise ValueError(('key or clock',n['bar'],m,t,e))
        follow[m]=t
        touch=e
        for other in notes:
            if other['h']!=h or other['q']<=beat:continue
            at=clock(other['q'])
            if at>=e+.18:break
            leap=abs(other['m']-m)>12
            reuse=n.get('suggested') and n.get('suggested')==other.get('suggested')
            if leap or reuse or other['m']==m:
                touch=min(touch,max(t+.04,at-(.19 if leap else .052)))
        match_note=match_nearby(observed,m,t)
        out=dict(t=t,e=e,touch=round(min(e,touch),3),h=h,m=m,bar=n['bar'],
                 beats=min(n['beats'],3 if score['meter']=='3/4' else 4),
                 vel=(match_note or n).get('vel',60))
        for attr in ['spell','suggested','tieBars']:
            if n.get(attr):out[attr]=n[attr]
        rendered.append(out)
    rendered.reverse()
    bars=[]
    beats,unit=map(int,score['meter'].split('/'))
    if not (unit==4 and beats in [2,3,4]):
        raise ValueError('Only simple 2/4, 3/4 or 4/4 supported in this recipe')
    for i,b in enumerate(score['bars']):
        pulse=[clock(b['q']+j*.5) for j in range(2*beats)]
        if len(set(pulse))!=len(pulse):raise ValueError(('Check phrase ending',b['bar']))
        bars.append(dict(bar=b['bar'],at=pulse[0],meter=score['meter'],pulse=pulse,
                         chordTimes=[pulse[0]],chords=[recipe['chords'][i]]))
    pedal=[[round(e['start'],3),min(duration,round(e['start']+e['dur'],3))]
           for e in pedals if e['dur']>.12 and 0<=e['start']<duration]
    info={k:v for k,v in take.items() if k in ('performer','original','url','attribution')}
    info.update(group=recipe['group'],label=recipe['label'],studyUrl=recipe.get('studyUrl'),
                hasHands=bool(recipe.get('hands')),review=len(pending))
    if len(notes)!=audit['attacks']:
        info['omitted']=audit['attacks']-len(notes)
    return dict(title=recipe['title'],recording=name,take=info,first=1,fifths=score['fifths'],
                tonic=score['tonic'],credit=score.get('credit'),notes=rendered,starts=[b['at'] for b in bars],
                bars=bars,duration=duration,pedals=pedal,lessons=recipe['lessons'])
