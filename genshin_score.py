"""BV1Mh411t7nY. Match the tutorial's blue/pink key lights and finger numbers
to the audio attacks of the first two-hand performance only (25 fps, 1080p).
"""
from bisect import bisect_right
from pathlib import Path
import json
import subprocess
import sys

import numpy as np

ROOT = Path(__file__).resolve().parent
WORK = ROOT/'.local-work'/'genshin'
START, END, FPS = 7.7, 138.5, 25
# Hand-checked bar landmarks in video seconds. Include the sustained measures.
DOWNBEATS = [
    8.04,10.76,13.48,16.12,18.64,20.92,23.12,25.44,
    28.12,30.44,32.84,35.32,37.84,40.2,42.52,44.8,
    47.52,49.80,52.24,54.68,57.04,59.28,61.52,63.80,
    66.20,68.52,70.8,73.32,75.72,77.92,80.20,82.52,
    84.88,87.08,89.52,92.04,94.96,97.32,99.68,102.04,
    104.44,106.92,109.32,112.10,114.76,117.20,119.44,121.92,
    124.64,127.04,129.76,132.84
]
HARMONY = """
G A/G G Am7/G G A/G G A/G
G F#m/G Cmaj7/G Am7/G G A/G G A/G
C D A A G A G A
C D A A G A G A
C D E E G A/G G A/G
G F#m/G Cmaj7/G Cmaj7/G G A G A
C D Esus4 E
""".split()
LESSONS = [
    [1,"左手先唱","先用左手 5、2、1 弹 G、D、B。下一小节低音不动，上方改为 E、C♯。听这两个音怎样改变色彩。"],
    [4,"弱起接入","听完左手三个音，右手在第 3 拍用 1 指接 D。下一小节让旋律和左手低音同时落下。"],
    [6,"旋律回转","右手把 D、C♯、B 放慢，用 5、4、3 指连起来。左手继续数三拍，别追着装饰音跑。"],
    [13,"主题再来","对照第 5 小节。用同一组左手伴奏，听右手第二次怎样改变节奏。"],
    [17,"低音转向","低音从 C 走到 D，再落向 A。先按住主旋律，单听下面的和弦换色。"],
    [21,"换到高音区","用右手唱出上方长音，左手 G 和 A 交替。换把时提前移动手腕，内声放轻。"],
    [29,"高音再现","对照第 21 小节。慢练第 30 小节前的短音，右手抬起后就准备下一组。"],
    [35,"留出两拍","左手先走 E、B、B，再听 G♯ 和低音 E。右手等第 36 小节最后一拍再接回 D。"],
    [37,"和声音块","左手从逐音分解改为双音同落。与开头对听，同样的旋律，伴奏怎样变得更轻。"],
    [41,"错开落键","左手三个音依次滚入，别一次砸下。右手延长时，听低音把句子托住。"],
    [45,"低八度回应","旋律移到低八度。先分手看清同一只手的双音，再对齐两手的第一拍。"],
    [51,"悬挂与解决","右手延长 E，左手的 A 先悬着，最后落到 G♯。听四度回到大三度，再让尾音消失。"]
]


def get_amt():
    path = WORK/'amt.json'
    if not path.exists():
        sys.path.insert(0,str(ROOT.parent/'hotel-california-chord-trainer'/'backend'))
        import piano_amt
        audio = subprocess.check_output(['ffmpeg','-v','error','-i',str(WORK/'piano.wav'),
                                         '-f','f32le','-ar','16000','-ac','1','-'])
        path.write_text(json.dumps(piano_amt.transcribe_audio(np.frombuffer(audio,'<f4').copy())))
    return json.loads(path.read_bytes())


def read_keys():
    # C4 is centered on x=864, each white key is 38.4 pixels wide.
    centers = {}
    for j in range(-14,20):
        m = 60+j//7*12+[0,2,4,5,7,9,11][j%7]
        x = round(864+j*38.4)
        centers[m] = (x,False)
        if m%12 in (0,2,5,7,9):
            centers[m+1] = (x+19,True)
    cmd = ['ffmpeg','-nostdin','-v','error','-i',str(WORK/'keys.mp4'),'-t',str(END),
           '-vf','crop=1920:156:0:554','-pix_fmt','rgb24','-f','rawvideo','pipe:1']
    events, held = [], {}
    with subprocess.Popen(cmd,stdout=subprocess.PIPE) as video:
        for i in range(round(END*FPS)):
            buf = video.stdout.read(156*1920*3)
            if not buf:
                break
            if i < START*FPS:
                continue
            a = np.frombuffer(buf,'uint8').reshape(156,1920,3)
            bands = [a[134:143].mean(0),a[15:23].mean(0)]
            for m,(x,black) in centers.items():
                r,g,b = bands[black][x-4:x+4].mean(0)
                if (b-r>46 and b-g>32) or (b-g>55 and r-g>44):
                    if m not in held:
                        event = dict(m=m,h=int(r>g+15),frame=i,off=i+1)
                        held[m] = event
                        events.append(event)
                    # Pick a stable glyph just after the light comes on.
                    if i-held[m]['frame']<=2:
                        patch = a[32:71,x-11:x+11] if black else a[97:133,x-17:x+17]
                        held[m]['glyph'] = patch.min(2)>195
                    held[m]['off'] = i+1
                else:
                    held.pop(m,None)
        video.stdout.read()
        if video.wait():
            raise RuntimeError("ffmpeg failed while reading tutorial keys")
    return events


def read_fingers(events):
    # One clear example per printed digit, separate sizes for white and black keys.
    examples = {34:[2,1,17,18,3],22:[5,45,48,24,20]}
    templates = {width:[events[i]['glyph'] for i in indices] for width,indices in examples.items()}
    for n in events:
        glyph = n.pop('glyph')
        models = templates[glyph.shape[1]]
        matches = [2*(glyph & model).sum()/(glyph.sum()+model.sum()) for model in models]
        n['demoFinger'] = int(np.argmax(matches))+1
        if max(matches)<.73 and n['frame']!=201:
            print('Review digit',n['frame']/FPS,n['m'],n['demoFinger'],round(max(matches),2))


def align(events, amt):
    # The same attack cannot be reused to explain a repeated note.
    unused = set(range(len(amt)))
    for n in events:
        when = n['frame']/FPS-START
        j = min((j for j in unused if amt[j]['midi']==n['m']),
                key=lambda j: abs(amt[j]['start']-when))
        assert abs(amt[j]['start']-when)<.095, n
        unused.remove(j)
        n.update(t=amt[j]['start'], vel=amt[j]['vel'])
    events.sort(key=lambda n:n['t'])
    # Merge slight offsets of a chord without swallowing rapid turns or rolled chords.
    group = []
    for n in events:
        if not group or n['t']-group[0]['t']>.045 or any(k['m']==n['m'] for k in group):
            group = []
        else:
            n['t'] = group[0]['t']
        group.append(n)
    (WORK/'extra-amt.json').write_text(json.dumps([amt[i] for i in sorted(unused)]))


def make_score(events,pedal):
    assert len(HARMONY)==len(DOWNBEATS)
    duration = round(END-START,3)
    starts = []
    for mark in DOWNBEATS:
        attacks = [n['t'] for n in events if abs(n['t']+START-mark)<.095]
        starts.append(min(attacks) if attacks else round(mark-START,3))
    bars = []
    for i,(a,b) in enumerate(zip(starts,starts[1:]+[duration])):
        # Keep six subdivisions even through sustained notes and the last decay.
        pulse = [round(a+(b-a)*k/6,3) for k in range(6)]
        bars.append(dict(bar=i+1,at=a,pulse=pulse,chordTimes=pulse[::2],chords=[HARMONY[i]]*3))
    for j,n in enumerate(events):
        t = n['t']
        i = bisect_right(starts,t)-1
        assert i>=0
        beat = bars[i]['pulse'][2]-starts[i]
        # A pedal sustains the sound; the captured key-up controls the hand.
        up = n.pop('off')/FPS-START
        n.pop('frame')
        nxt = next((k['t'] for k in events[j+1:] if k['h']==n['h'] and k['t']>t),duration)
        touch = round(min(duration,max(t+.03,up)),3)
        length = (min(touch,nxt)-t)/beat
        value = min([.125,.25,.5,.75,1,1.5,2,2.5,3,4,6],key=lambda x:abs(x-length))
        n.update(bar=i+1,touch=touch,e=touch,beats=value,suggested=n['demoFinger'])
        assert 0<=t<touch<=duration
    pedals = [[p['start'],round(min(duration,p['start']+p['dur']),3)] for p in pedal if p['dur']>.1]
    data = dict(title='原神主题曲 · 双手常速',recording='genshin',first=1,fifths=2,tonic=2,
                credit=dict(source='https://www.bilibili.com/video/BV1Mh411t7nY/',
                            segment=[START,END],fingers='Keyboard overlay; blue left, pink right'),
                notes=events,starts=starts,bars=bars,duration=duration,pedals=pedals,lessons=LESSONS)
    (ROOT/'genshin.json').write_bytes((json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    print(len(events),'key lights with matching attacks,',len(bars),'bars,',len(pedals),'pedals')


if __name__=='__main__':
    audio,pedal = get_amt()
    notes = read_keys()
    assert len(notes)==284, 'Check video format, frame rate and keyboard coordinates'
    read_fingers(notes)
    # First digit appears during a fade-in. Confirmed manually at 8.28 s.
    notes[0]['demoFinger'] = 5
    align(notes,audio)
    make_score(notes,pedal)
