"""BV1cA4y1o7TW P1 only. Derive a practice reduction, never replace the recording.
Run luft_audio, poet_review, ensemble_models and luft_guitar before this step.
"""
import argparse
from collections import Counter
from pathlib import Path
import json
import numpy as np
import soundfile as sf
from scipy.signal import find_peaks

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work/luft'
SPAN = 180 / 93   # 6 eighths at quarter = 93. Downbeats checked below.
ORIGIN = .063
STARTS = [round(ORIGIN + SPAN*i, 3) for i in range(53)]
END = 102.864
# Harmonic reading, checked against the bass. Slash means inversion, @ marks
# the eighth at which a new harmony begins. The end is a loop turnaround.
CHORDS = (
    ['Dbadd9', 'Eb/Db', 'Ab/Db', 'Fm7']*2 +
    ['Dbmaj9', 'Ebsus4 Eb@4', 'Fm7', 'Fm7']*4 +
    ['Dbadd9','Eb/Db','Ab/Db','Fm7/Db','Dbadd9','Eb/Db','Fm7','Db Eb@4',
     'Fm7 Eb/G@4','Ab','Bbm Cm@4','Db Ebsus4@4',
     'Gm7 F/A@4','Bbsus4 Bb@3','Cm7 Dm7@4','Ebadd9 Fsus4@4 F@6',
     'Gm F@4','Dm7 Ebadd9@3','Cm7/G Dm7/A@4','Ebadd9/Bb','Ebadd9/Bb',
     'Dbsus2','Dbsus2','Dbsus2','Db','Cm7','Fm9 Bdim7/C@3 Bm7@5',
     'Bbm7 Cm7@3 Dbmaj7@5','Eb7sus4 Eb7@5'])
LESSONS = [
 [1,'先找两大拍','每小节数「一二三，四五六」。先跟低音唱，再切到吉他，听和弦中间的空隙。'],
 [5,'重复的底色','先保持低音，听上方两个音怎样换位。把第一句和第二句连起来。'],
 [8,'鼓花起步','第三拍后听通鼓和军鼓滚入，第 9 小节第一拍接底鼓。先只听鼓，再换回合奏。'],
 [9,'贝斯和鼓落稳','第 1 拍踩底鼓，第 4 拍轻敲边击。让贝斯带动换和弦，吉他留出重音。'],
 [17,'钢琴和扫弦','先弹左手的长音，再加右手。遇到连续扫弦时，钢琴不用跟着每一下重复。'],
 [25,'抬高音区','右手先练最高的旋律，再补下方八度。留白处让吉他和铺底声部接过去。'],
 [29,'加花过渡','先跟底鼓保持两大拍，注意通鼓的过渡。第 32 小节后半换到属和弦。'],
 [33,'和弦加快','试着只在第 1 和第 4 拍换和弦。听低音一步步上行，再加最高声部。'],
 [37,'抬高全音','首调 1 从 A♭ 换到 B♭。先跟贝斯走 G、A、B♭，再把钢琴与鼓合起来。'],
 [41,'强拍移位','第 42 小节听军鼓落在第 1 和第 5 拍。第 44 小节鼓花后停住，听余音过去。'],
 [46,'收回钢琴','回到 A♭，吉他已经停了。先听 D♭ 低音，右手 G 给挂留和弦添了一点悬念。'],
 [51,'三组两拍','连续两小节按「一二、三四、五六」换和弦。最后听 A♭ 下行到 G，末拍留空。']
]

def read(name):
    return json.loads((WORK/(name+'.json')).read_bytes())

def bar_at(t):
    return max(1,min(53,int((t-ORIGIN+.001)//SPAN)+1))

def bars():
    rows=[]
    for i,desc in enumerate(CHORDS):
        at=STARTS[i]
        pulse=[round(at+k*SPAN/6,3) for k in range(6)]
        changes=[s.split('@') for s in desc.split()]
        rows.append(dict(bar=i+1, at=at, meter='6/8', pulse=pulse,
                         chords=[c[0] for c in changes],
                         chordTimes=[pulse[int(c[1])-1 if len(c)>1 else 0] for c in changes]))
    return rows

def nearby(events, midi, t, tol=.064):
    return min((e for e in events if e['midi']==midi and abs(e['start']-t)<=tol),
               key=lambda e:abs(e['start']-t), default=None)

def piano_candidates():
    stem,pedal=read('piano-amt')
    mix=read('mix-amt')[0]
    poet=read('poet-review')['notes']
    mt=[dict(midi=e['m'],start=e['t']) for name in ('mix','piano')
        for e in read(name+'-notes') if e['program']==0]
    keep=[]
    for e in stem+poet:
        m,t,v=e['midi'],e['start'],e['vel']
        if not 28<=m<=96 or e['dur']<.045 or t>102.1: continue
        if nearby(keep,m,t,.083): continue
        a,b,c,d=(nearby(xs,m,t) for xs in [stem,poet,mix,mt])
        weight=2*bool(a)+3*bool(b)+bool(c)+bool(d)
        # Guitar tremolo bleeding through the intro can fool both piano nets.
        if t<14.5 and max((a or {}).get('vel',0),(b or {}).get('vel',0))<57 and not c: continue
        if not (a and b or b and b['vel']>=55 and (c or d) or
                a and a['vel']>=63 and (c and d or c and a['vel']>=76)): continue
        times=[x['start'] for x in [a,b,c] if x]
        time=float(np.median(times))
        keep.append(dict(midi=m,start=time,vel=v,dur=(a or b)['dur'],rank=weight+v/100))
    return sorted(keep,key=lambda x:x['start']),pedal

def playable(group):
    # Reduce stacked orchestral doublings to two hands, preserving strong evidence.
    seq=sorted(group,key=lambda x:x['midi'])
    def hand(notes,side):
        options=[[]]
        for low in notes:
            reach=[x for x in notes if 0<=x['midi']-low['midi']<=12]
            options.append(sorted(reach,key=lambda x:-x['rank'])[:5])
        def score(xs):
            return sum(x['rank']-.16*abs(x['midi']-(70 if side else 48)) for x in xs)
        best=max(options,key=score)
        return score(best),[(side,x) for x in best]
    choices=[]
    for j in range(len(seq)+1):
        a,L=hand(seq[:j],0)
        b,R=hand(seq[j:],1)
        choices.append((a+b,L+R))
    return max(choices,key=lambda z:z[0])[1]

def keyboard():
    keep,pedal=piano_candidates()
    groups=[]
    for e in keep:
        if not groups or e['start']-groups[-1][0]['start']>.058: groups.append([])
        groups[-1].append(e)
    notes=[]
    for g in groups:
        t=round(float(np.median([e['start'] for e in g])),3)
        grid=min(STARTS,key=lambda s:abs(s-t))
        if 0<grid-t<.055: t=grid
        for h,e in playable(g):
            notes.append(dict(m=e['midi'],h=h,t=t,bar=bar_at(t),vel=e['vel'],
                              e=round(min(END,t+e['dur']),3)))
    following={}
    for n in reversed(notes):
        t=n['t']
        stop=min(n['e'],following.get(n['m'],END),102.32)
        n['e']=round(max(t+.04,stop),3)
        following[n['m']]=t
        n['touch']=round(min(n['e'],t+1.6),3)
        length=(n['e']-t)*93/60
        n['beats']=min([.125,.25,.5,.75,1,1.5,2,3],key=lambda v:abs(length-v))
    pedals=[[x['start'],round(min(END,x['start']+x['dur']),3)] for x in pedal if x['dur']>=.12]
    return notes,pedals

DRUMS=[(36,35),(38,37,40),(45,41,43,47,48,50),(42,44,46,70),(49,51,52,53,55,57,59)]

def percussion(rhythm):
    def gm(name):
        return [dict(start=e['t'],midi=i,m=e['m']) for e in read(name+'-notes')
                if e['program']==128 for i,kit in enumerate(DRUMS) if e['m'] in kit]
    stem,mix=gm('drums'),gm('mix')
    out=[]
    for i,threshold in enumerate([.22,.24,.32,.22,.30]):
        act=rhythm['d_drums'][:,i]
        peaks=find_peaks(act,height=threshold,distance=7)[0]
        for k in peaks:
            t=k/100
            if t<14.6 or t>102.1: continue
            a,b=nearby(stem,i,t,.045),nearby(mix,i,t,.045)
            support=np.max(rhythm['d_mix'][k-4:k+5,i])>=threshold
            if not (a or b or support and act[k]>=threshold+.13): continue
            when=(a or b or {}).get('start',t)
            boundary=min(STARTS,key=lambda s:abs(when-s))
            if 0<boundary-when<.035: when=boundary
            when=round(when,3)
            out.append(dict(t=when,m=(a or b or {}).get('m',DRUMS[i][0]),lane=i,
                            vel=round(float(act[k])*100),bar=bar_at(when),provisional=not (a or b)))
    return sorted(out,key=lambda e:e['t'])

def build():
    rhythm=np.load(WORK/'rhythm.npz')
    db=find_peaks(rhythm['b_mix'][1],height=-1,distance=73)[0]/50
    assert len(db)>38 and max(min(abs(t-s) for s in STARTS) for t in db)<.060
    assert abs(sf.info(WORK/'mix.wav').duration-END)<.001 and len(CHORDS)==53
    notes,pedals=keyboard()
    drums=percussion(rhythm)
    for hand in [0,1]:
        for t in set(n['t'] for n in notes):
            keys=[n['m'] for n in notes if n['t']==t and n['h']==hand]
            assert not keys or (len(keys)==len(set(keys))<=5 and max(keys)-min(keys)<=12)
    assert all(STARTS[n['bar']-1]<=n['t']<n['e']<=END for n in notes)
    return dict(title='鲁夫特悬空海港 · 旧版',recording='luft',first=1,fifths=-4,tonic=8,
                notes=notes,starts=STARTS,bars=bars(),duration=END,pedals=pedals,
                lessons=LESSONS,drums=drums)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    chart=build()
    path=ROOT/'luft.json'
    if args.check:
        assert chart==json.loads(path.read_bytes())
    else:
        path.write_bytes((json.dumps(chart,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    print('Luft P1',END,'seconds',len(STARTS),'bars',len(chart['notes']),'piano',
          len(chart['drums']),'percussion',Counter(n['lane'] for n in chart['drums']))
