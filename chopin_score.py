"""Chopin Op.9/2. Convert Mutopia 1590 (Rolls MusicXML) to a practice
score, and follow the two short performances in BV1hF4m1A7Hi.
The generated score retains Renato Biolcati Rinaldi's CC BY-SA 3.0 licence.
Run from FretGlass. Source media, analysis files and stems stay local.
"""
import argparse
import json
import subprocess
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / '.local-work' / 'chopin'
CREDIT = dict(engraving='Renato Biolcati Rinaldi · G. Schirmer 1881 · Mutopia 1590',
              source='https://rolls.orchestrion.app/s/chopin-nocturne-op9-2/',
              license='https://creativecommons.org/licenses/by-sa/3.0/',
              changes='FretGlass: timing, hands, dynamics, ties, practice ornaments and teaching cues')
PERF=json.loads((ROOT/'chopin-performance.json').read_text('utf8'))
# Absolute eighth-note attacks in the opening demonstration, grouped by bass.
OPENING = [
    [1.491,2.158,2.751,3.278,3.922,4.572,5.22,5.885,6.44,7.086,7.751,8.352],
    [8.938,9.542,10.109,10.976,11.56,12.11,12.716,13.365,13.986,14.636,15.244,15.866],
    [16.454,17.002,17.553,18.146,18.812,19.4,19.975,20.52,21.09,21.724,22.334,22.938],
    [23.562,24.183,24.982,25.74,26.573,27.13,27.892,28.466,29.07,29.61,30.198,30.795],
]
# Structural harmony per dotted quarter. Chromatic passing chords are a reading.
PROGRESSION = {
    1:'Eb Bdim7/Eb Eb Eb/D', 2:'C7 C7 Bbdim7/F Fm', 3:'Bb7 G7/B Cm Adim7',
    4:'Bb7sus4 Bb7 Eb Eb', 9:'Bb Bb F/A F/A', 10:'Ab Abm Eb Eb',
    11:'Edim7 C7/E F7 Gm', 12:'Cm F7 Bb Bb7',
    13:'Eb Bb7/Eb Eb Eb/D', 21:'Eb Bb7/Eb Eb Eb/D',
    25:'Abm/Eb Abm/Eb Eb Eb', 26:'Abm/Eb Abm/Eb Eb Eb',
    27:'Bb7/Eb Bb7/Eb Eb F7/A', 28:'Bb7sus4 Bb7 Eb Eb',
    29:'Abm Abm Eb Eb', 30:'Abm Abm Eb F7/A', 31:'Bb7sus4 G7/B Cm F7/A',
    32:'Bb7 Bb7 Bb7 Bb7', 33:'Eb Eb Eb Eb', 34:'Eb Eb Eb Eb'
}

def score_source():
    with ZipFile(CACHE/'mutopia.mxl') as z:
        tree = ET.fromstring(z.read(next(n for n in z.namelist() if n.endswith('.musicxml'))))
    bars = tree.findall('part/measure')
    assert len(bars) == 35 and bars[0].findtext('attributes/divisions') == '48'
    return bars

def read_bar(measure):
    position = 0
    events, pedal = [], []
    for item in measure:
        length = int(item.findtext('duration', '0'))
        if item.tag in ('backup', 'forward'):
            position += (-1 if item.tag == 'backup' else 1)*length
        mark = item.find('direction-type/pedal')
        if mark is not None:
            pedal.append((position, mark.get('type')))
        if item.tag != 'note':
            continue
        if item.find('chord') is None:
            at = position
            position += length
        pitch = item.find('pitch')
        if pitch is None:
            continue
        step = pitch.findtext('step')
        alt = int(pitch.findtext('alter','0'))
        m = (1+int(pitch.findtext('octave')))*12+'C D EF G A B'.index(step)+alt
        hand = int(item.findtext('staff')=='1')
        events.append((at,hand,m,length,item,step+('♯' if alt>0 else '♭')*abs(alt)))
    return events, pedal

def emit(rows, bar, m, h, t, e, beats, spell=None, finger=None, vel=None, **extra):
    n = dict(m=m,h=h,t=round(t,3),e=round(e,3),bar=bar,beats=round(beats,4),
             vel=vel or (79 if h else 62 if m<53 else 51), **extra)
    if spell: n['spell'] = spell
    if finger and finger[0] in '12345': n['suggested'] = int(finger[0])
    rows.append(n)
    return n

def finish(rows, starts, duration, pedals, first=1):
    # Merge unisons printed in two voices. Pedal resonance does not hold a key.
    unique = {}
    for n in sorted(rows,key=lambda n:(n['t'],n['h'],n['m'])):
        key = n['t'],n['m']
        if key not in unique or n['e']>unique[key]['e']: unique[key]=n
    notes = list(unique.values())
    upcoming = {}
    for n in reversed(notes):
        m = n['m']
        n['e'] = min(n['e'],upcoming.get(m,duration),duration)
        n['touch'] = round(n['e']-min(.045,.09*(n['e']-n['t'])),3)
        upcoming[m] = n['t']
        assert n['touch']>n['t'] and 21<=m<=108, n
    bars=[]
    for i,at in enumerate(starts,first):
        j = i if i in PROGRESSION else i-8 if 17<=i<=20 else (i-1)%4+1
        bars.append(dict(bar=i,at=at,chords=PROGRESSION[j].split()))
    return dict(credit=CREDIT,first=first,notes=notes,starts=starts,bars=bars,
                duration=round(duration,3),pedals=pedals)

def full(bars):
    rows,starts,pedals=[],[],[]
    ties={}
    begin=.35
    emit(rows,1,70,1,begin,begin+30/66,.5,'B♭','1')
    base=begin+30/66
    held=None
    for bar in range(1,35):
        def clock(q):
            # Measure 32 is an unmetered cadenza in this edition. Do not
            # stretch its sixty-four rapid notes into ordinary sixteenths.
            return base+min(q,336)*60/66/48+max(0,q-336)*.105/12
        starts.append(round(begin if bar==1 else base,3))
        events,marks=read_bar(bars[bar])
        for pos,kind in marks:
            at=round(clock(pos),3)
            if kind=='start': held=at
            elif held is not None:
                pedals.append([held,at])
                held=None
        grace=defaultdict(list)
        # In m.34 the other voice doubles the tied B-flat. It is one held key.
        continued={(q,h,m) for q,h,m,d,n,_ in events if n.find("tie[@type='stop']") is not None}
        for q,h,m,d,n,spell in events:
            if not d:
                grace[q,h].append((m,spell))
                continue
            at,stop=clock(q),clock(q+d)
            if n.find("tie[@type='stop']") is not None:
                old=ties.pop((h,m))
                old['e']=round(stop,3)
                old['beats']+=d/48
                continue
            if (q,h,m) in continued: continue
            group=grace.pop((q,h),[])
            for i,(gm,gs) in enumerate(group):
                entry=at+.067*i
                emit(rows,bar,gm,h,entry,entry+.066,.125,gs,vel=58,ornament=True)
            at+=len(group)*.067
            # One explicit practice realization of the turns, mordents and trills.
            offsets=None
            if n.find('.//turn') is not None: offsets=[0,1,0,-1,0] if bar==2 else [0,2,0,-1,0]
            if n.find('.//inverted-mordent') is not None: offsets=[0,2,0]
            if n.find('.//trill-mark') is not None:
                offsets=([0,2]*6+[0]) if d>=72 else [0,2,0]
            if offsets:
                step=(stop-at)/len(offsets)
                for i,off in enumerate(offsets):
                    emit(rows,bar,m+off,h,at+step*i,at+step*(i+1),d/48/len(offsets),
                         spell if not off else None,vel=71,ornament=True)
                continue
            row=emit(rows,bar,m,h,at,stop,d/48,spell,n.findtext('.//fingering'))
            if n.find("tie[@type='start']") is not None: ties[h,m]=row
        assert not grace
        base=clock(1152 if bar==32 else 288)
    assert not ties
    chart=finish(rows,starts,base+.6,pedals)
    for b in chart['bars']:
        at=b['at']+(30/66 if b['bar']==1 else 0)
        b['pulse']=[] if b['bar']==32 else [round(at+i*30/66,3) for i in range(12)]
    return chart

def opening(bars):
    # Keep the written bass and inner voices; AMT frequently detects octaves
    # of the same attack as extra notes, even on the single B-flat pickup.
    out=[]
    emit(out,1,70,1,.694,1.491,.5,'B♭','1')
    grid=OPENING+[[31.422]]
    for bar in range(1,5):
        ts=grid[bar-1]+[grid[bar][0]]
        def stamp(q):
            slot,rem=divmod(q,24)
            if not rem:return ts[slot]
            if bar==4 and q in (84,108,132):return {84:26.25,108:26.86,132:27.49}[q]
            return ts[slot]+(ts[slot+1]-ts[slot])*rem/24
        for q,h,m,d,n,spell in read_bar(bars[bar])[0]:
            if bar==1 and h and q==72:continue
            if bar==1 and h and q==0:d=96
            if bar==2 and h and q==48:
                turn=[10.109,10.36,10.483,10.62,10.78,10.976]
                for i,key in enumerate([72,73,72,71,72]):
                    emit(out,bar,key,1,turn[i],turn[i+1],.125,ornament=True)
            else:emit(out,bar,m,h,stamp(q),stamp(q+d),d/48,spell,n.findtext('.//fingering'))
    for h,m in enumerate([51,79]):emit(out,5,m,h,31.422,32.57,1)
    pedals=[[max(.694,p['start']),min(32.86,round(p['start']+p['dur'],3))]
            for p in PERF['openingPedals'] if p['start']<32.8]
    chart=finish(out,[.694,8.938,16.454,23.562,31.422],33,pedals)
    for b,pulse in zip(chart['bars'],grid):
        b['pulse']=pulse
    return chart

def variation(bars):
    v=PERF
    # M.7 contains RH anticipations of 27 and 31 ms. Preserve those and the
    # short F–G pair. Only join attacks within 5 ms in this measure.
    grid=v['grid']+[[v['tail_left'][0]]]
    out=[]
    for m in v['pickup_left'][1]:
        emit(out,5,m,0,v['pickup'],grid[0][0],.5)
    for i,ts in enumerate(grid[:-1]):
        ends=ts[1:]+[grid[i+1][0]]
        for q,h,m,d,n,spell in read_bar(bars[i+5])[0]:
            if not h:
                emit(out,i+5,m,0,ts[q//24],ends[q//24],d/48,spell)
    emit(out,9,46,0,grid[-1][0],34.12,.5)
    starts=[v['pickup'],9.162,16.576,24.375,grid[-1][0]]
    anchors=[a for ts in grid for a in ts]
    right=[]
    for at,m in v['right']:
        near=min(anchors,key=lambda a:abs(at-a))
        tolerance=.005 if starts[2]<=at<starts[3] else .040
        right.append((near if abs(near-at)<tolerance else at,m))
    for i,(at,m) in enumerate(right):
        end=right[i+1][0] if i+1<len(right) else 34.12
        bar=4+sum(s<=at for s in starts)
        beats=min((.125,.25,.5,1,1.5,2),key=lambda q:abs(q*1.24-(end-at)))
        note=emit(out,bar,m,1,at,end,beats)
        if end-at<.2: note['ornament']=True
        if bar==7:
            note['suggested']=4 if at==19.251 else {76:1,77:2,79:3,74:1,75:2,72:1}[m]
    pedals=[[p['start'],round(p['start']+p['dur'],3)] for p in v['pedals'] if p['dur']>.18]
    chart=finish(out,starts,v['end'],pedals,5)
    for b,pulse in zip(chart['bars'],grid):
        b['pulse']=pulse
    return chart

def audio(song,chart,start,seconds):
    from split_hands import separate,shift_c
    dest=ROOT/'.local-work'/song
    dest.mkdir(exist_ok=True)
    raw=dest/'piano.wav'
    tail=.075 if isinstance(chart,dict) else .6
    fade=f'afade=t=in:d=0.06,afade=t=out:st={seconds-tail}:d={tail}'
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(start),'-t',str(seconds),'-i',
                    str(CACHE/'source.m4a'),'-af',fade,'-ar','44100','-ac','2',str(raw)],check=True)
    for suffix,steps in [('',0),('-c',-3)]:
        shift_c(raw,dest/('piano'+suffix+'.mp3'),steps)
    if isinstance(chart,dict):
        if not chart['twoHands']: return
        path=dest/'practice.json'
        path.write_text(json.dumps(chart),encoding='utf8')
        chart=path
    for pitch in (False,True):
        for strict in (False,True):
            separate(raw,chart,ROOT/'.local-work/hands'/song,-3,pitch,strict)

def write(name,data):
    dest=ROOT/(name+'.json')
    dest.write_bytes((json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    if isinstance(data,list):
        for clip in data:
            print(clip['id'],len(clip['notes']),clip['duration'],flush=True)
    else:
        print(name,len(data['notes']),len(data['starts']),data['duration'],flush=True)
    return dest

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--audio',action='store_true')
    args=parser.parse_args()
    bars=score_source()
    write('chopin-score',full(bars))
    opening_file=write('chopin',opening(bars))
    var_file=write('chopin-var',variation(bars))
    if args.audio:
        audio('chopin',opening_file,0,33)
        audio('chopin-var',var_file,PERF['offset'],PERF['end'])
