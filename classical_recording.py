"""Prepare local performances. Reuse calibrated source audio and piano_amt results."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / '.local-work'
# Leading silence only. Keep the entire decay after the last note.
TAKES = {
    'chopin-full': ('chopin/BV1EQUUzkEVd.m4a', 0, -3),
    'moonlight': ('moonlight/full-source.ogg', 4.20, -1),
}


def transcribe(track):
    name, skip, shift = TAKES[track]
    dest = CACHE / track
    dest.mkdir(exist_ok=True)
    src = CACHE / name
    digest = hashlib.sha256(src.read_bytes()).hexdigest()
    wav = dest / 'full.wav'
    amt = dest / 'full-amt.json'
    if amt.exists() and wav.exists():
        prev = json.loads(amt.read_bytes())
        if prev['sha256'] == digest and prev['skip'] == skip:
            return prev
    sys.path.insert(0, str(ROOT.parent / 'hotel-california-chord-trainer' / 'backend'))
    import piano_amt
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(skip),'-i',src,'-ac','2','-ar','44100',
                    '-c:a','pcm_s24le',wav],check=True)
    data = np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',wav,
              '-ar','16000','-ac','1','-f','f32le','-']),'<f4').copy()
    notes, pedals = piano_amt.transcribe_audio(data)
    cache = dict(notes=notes,pedals=pedals,duration=round(len(data)/16000,3),sha256=digest,skip=skip)
    amt.write_text(json.dumps(cache),encoding='utf8')
    return cache



def match(score, take):
    """Match the written attacks to nearby performed chords with insertions and deletions."""
    attacks = {}
    for n in score['notes']:
        attacks.setdefault(n['t'],set()).add(n['m'])
    pitches = list(attacks.values())
    written = np.array(list(attacks))
    observed = take['notes']
    times = np.array(sorted(set(n['start'] for n in observed)))
    keys = np.zeros((len(times),109),np.float32)
    for n in observed:
        pos = times.searchsorted(n['start'])
        a,b = times.searchsorted([n['start']-.11,n['start']+.11])
        level = np.clip(n['vel']/32,.55,1)
        weights = level * np.exp(-.5*((times[a:b]-times[pos])/.062)**2)
        block = keys[a:b,n['midi']]
        np.maximum(block,weights,out=block)
    hits = np.array([keys[:,list(p)].sum(axis=1) for p in pitches])
    reward = hits*1.2 - np.array([len(p) for p in pitches])[:,None]*.23 - .12
    rate = (times[-1]-times[0])/(written[-1]-written[0])
    # Find a monotone sequence of attacks. Skip weak/extra model notes for
    # free, but avoid fitting different melody notes to one rolled chord.
    best = np.full_like(reward,-1e6)
    links = {}
    for i,row in enumerate(reward):
        js = np.flatnonzero(row>.05)
        if not js.size:
            continue
        best[i,js] = row[js]-.6*i-.35*(times[js]-times[0])
        for k in range(max(0,i-14),i):
            prev = np.flatnonzero(best[k]>-1e5)
            if not prev.size:
                continue
            dt = times[js,None]-times[prev]
            ratio = dt/((written[i]-written[k])*rate)
            # Rubato can be quite strong at a phrase ending.
            cost = .39*np.abs(np.log(np.maximum(.001,ratio)))**1.6
            cost[dt<.034]=1e6
            values = best[k,prev] - cost - .36*(i-k-1)
            idx = np.argmax(values,axis=1)
            candidates = values[np.arange(len(js)),idx]+row[js]
            good = candidates > best[i,js]
            best[i,js[good]] = candidates[good]
            for j,v in zip(js[good],prev[idx[good]]):
                links[i,j] = k,v
    i,j = np.unravel_index(np.argmax(best + .4*np.arange(len(written))[:,None]),best.shape)
    route = []
    while True:
        route.append((i,j))
        if (i,j) not in links:
            break
        i,j = links[i,j]
    route.reverse()
    assert route[0][0]==0 and route[-1][0]==len(written)-1, (route[0],route[-1])
    xy = [(written[i],times[j]) for i,j in route]
    x,y = zip(*xy)
    path = np.interp(written,x,y)
    aligned = np.searchsorted(times,path).clip(0,len(times)-1)
    audit = []
    for idx,at in enumerate(written):
        group = [n for n in score['notes'] if n['t']==at]
        score_pitches = sorted(pitches[idx])
        found = [m for m in score_pitches if keys[aligned[idx],m]>.28]
        audit.append(dict(bar=group[0]['bar'],t=float(at),sec=round(float(path[idx]),4),
                          chord=score_pitches,found=found))
    return audit


def align(track):
    source = 'moonlight' if track=='moonlight' else 'chopin-score'
    score = json.loads((ROOT/(source+'.json')).read_bytes())
    record = transcribe(track)
    report = match(score,record)
    (CACHE/track/'synchronization.json').write_text(json.dumps(report),encoding='utf8')
    print(track,'matched groups',sum(bool(a['found']) for a in report),'of',len(report),flush=True)
    times = {a['t']:a['sec'] for a in report}
    duration = record['duration']
    # Preserve the last sustained chord and decay. Never shrink all bars by
    # the fraction of silence at either end of the track.
    last = max(record['notes'],key=lambda n:n['start'])
    times[score['duration']] = min(duration,max(last['start']+1,last['start']+last['dur']))
    x,y = zip(*sorted(times.items()))
    def clock(t):
        return round(float(np.interp(t,x,y)),3)
    moon = track=='moonlight'
    for row in score['bars']:
        t = row['at']
        if moon:
            row['pulse'] = [clock(t+i*20/score['bpm']) for i in range(12)]
            for ch in row['changes']:
                ch['at'] = clock(ch['at'])
        else:
            row['pulse'] = [clock(p) for p in row['pulse']]
        row['at'] = clock(t)
    score['starts'] = [clock(t) for t in score['starts']]
    score['pedals'] = [[p['start'],round(min(duration,p['start']+p['dur']),3)]
                       for p in record['pedals'] if p['dur']>.14]
    for n in score['notes']:
        n['t'] = clock(n['t'])
        for voice in ([n,n['arp']] if 'arp' in n else [n]):
            voice['e'] = max(clock(voice['e']),round(n['t']+.025,3))
            voice['touch'] = min(voice['e'],max(clock(voice['touch']),round(n['t']+.016,3)))
        assert 0<=n['t']<n['touch']<=n['e']<=duration
    score['duration']=duration
    score['recording']=track
    dest=ROOT/(track+'-live.json')
    dest.write_bytes((json.dumps(score,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    print('wrote',dest.name,duration,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('songs',nargs='*',default=list(TAKES))
    for song in parser.parse_args().songs:
        align(song)
