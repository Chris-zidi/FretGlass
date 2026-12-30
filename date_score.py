"""RADWIMPS / Date, BV1JW411D7rX. Rebuild the practice reduction.

The source is a soundtrack over animated cover art. Hand assignments are
playable estimates. There are no filmed fingers, key lights or pedal data.
Run python date_score.py after transcribing source.m4a to .local-work/date/
amt.json using piano_amt, or reuse the checked-in notes without audio caches.
Keep the full soundtrack clock including the two-note upbeat and final decay.
"""
import json
from bisect import bisect_right
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WORK = ROOT / '.local-work' / 'date'
OUT = ROOT / 'date.json'
DURATION = 245.077
# Performed downbeats, not inferred from a single tempo. The opening pairs
# 3 beats of motion and 4 of space. The middle dance doubles the beat.
DOWNBEATS = [
    .743,3.63,7.53,10.44,14.34,17.20,21.09,24.02,
    27.90,31.72,35.61,39.47,43.37,47.20,51.10,54.98,
    58.77,62.65,66.56,70.38,74.30,78.12,82.06,85.89,
    90.76,92.20,93.65,95.11,96.55,98.00,99.44,100.92,
    102.37,103.81,105.27,106.71,108.16,109.62,111.10,112.53,
    113.94,115.41,116.86,
    118.81,122.69,126.60,130.44,134.31,138.16,142.10,145.95,149.81,153.69,
    157.54,160.43,164.31,167.19,171.07,173.96,177.87,180.79,
    184.63,187.52,191.40,194.31,198.21,201.07,204.96,207.85,
    211.70,215.61,219.49,223.32,227.21,231.07,234.94,238.84,
]
# Suggested harmonies fill in omitted thirds. Keep colour tones in the
# lessons, not in the keyboard-event list.
INTRO = ['Fmaj7 G7 Em7', 'Fmaj7', 'F G Em7', 'F'] * 2
RIFF = ['Fadd9', 'Am Gsus4', 'Fadd9', 'Am G', 'Fadd9', 'Am Gsus4', 'Fmaj7', 'Fmaj7']
HARMONY = (INTRO + RIFF +
           ['Gsus4', 'Am7', 'Fadd9', 'C Gsus4'] * 2 +
           ['Dm7', 'Em7', 'Am7', 'Gsus4'] * 3 +
           ['Dm7','Em7','F','F6','Fmaj7','Fadd9','Fadd9'] +
           RIFF + ['Fmaj7','Fmaj7'] + INTRO * 2 +
           ['Fadd9','Am Gsus4','Fadd9','Am G','Fmaj7','Fmaj7','Fmaj7','Fmaj7'])
LESSONS = [
    [1, '先唱弱起', '右手先轻弹 C、D，落到 E 时左手才进 F。数三拍走动，再用四拍听长音和下一句的弱起。'],
    [5, '问答换尾音', '前句从 C、D 开始，后句换成 G、A。单听左手 F、G、E、F，右手的落音却从 E 换成了 A。'],
    [9, '五个音一组', '右手先慢练 C、G、C、G、C。长的空隙里继续数拍，下一组从拍子中间进入。左手保持 F。'],
    [12, '高音往回落', '低音从 A 走到 G 时，右手从高音 C 开始向下折返。先接稳末尾的 B 到下一小节的 C。'],
    [17, '八度之间的回答', '先弹左手的低音 G 和上方的 G，保持均匀。右手在空隙里唱 C、D，别跟着左手一起加重。'],
    [24, '多留一拍', '这一句结束时多数一拍。听长音退开，再把新的三拍子数成一强两轻。'],
    [25, '三拍的短句', '左手弹低音 D，再轻弹两次高八度 D。右手从后半拍回答。慢练时先对齐每小节的低音。'],
    [39, '从短音到长线', '把 C、D、E、G 四个落点连成一句。G 之后留出换气，保持手腕松弛，等下一组五音再进。'],
    [44, '分清钢琴和铺底', '右手回到 C、G 的五音型。对照原声与钢琴，留意背景中逐渐变长的声部，手指不用一直按住它。'],
    [50, '弦乐托住节拍', '原声的长线在换音，右手仍围着 C 弹 D、E。先保持短音均匀，再听两层声音怎样分开。'],
    [54, '主题回来', '与开头同样的两音弱起。提前松开前一句的手指，听见 C、D 时再带出新的 E。'],
    [62, '整句低八度', '把双手一起挪到低八度，先对齐左手 F 和右手 E。指距不变，听音色怎样变厚。'],
    [70, '低音加厚', '左手先只弹低音 F、A、G，再加上方八度。右手保持轻巧，听原声弦乐怎样把五音型连起来。'],
    [74, '尾声留白', '右手换成 C、E、C、D、C。最后一组松键后听余响，别把背景的长音再弹一遍。'],
]


def meter(bar):
    if bar == 24:
        return 5
    if (bar <= 8 and bar % 2 or 25 <= bar <= 42 or 54 <= bar <= 69 and bar % 2 == 0):
        return 3
    return 4


def section(t):
    if t < 27.8 or 157 <= t < 211.65:
        return 'theme'
    if t < 58.7 or 118.75 <= t < 157:
        return 'riff'
    if t < 90.7:
        return 'octave'
    return 'dance' if t < 118.75 else 'outro'


def hand(t, m):
    part = section(t)
    if part == 'theme':
        if t >= 184:
            m += 12
        # G4 changes hands: a left-hand downbeat, but a right-hand pickup
        # and the last eighth of the answering phrase.
        if m == 67:
            return int(not any(abs(t-b-.966) < .1 for b in DOWNBEATS))
        return int(m >= 69)
    if part == 'riff':
        return int(m >= 71)
    if part == 'octave':
        if m in (67, 69) and (66.5 <= t < 70.35 or 82 <= t < 85.85):
            return 1
        return int(m >= 71)
    if part == 'dance':
        return int(m >= 69 or m == 67 and any(abs(t-v)<.08 for v in [93.89,99.67,105.51]))
    return int(m >= 59)

def piano_attack(t, m, v):
    # Compare repeated motifs with the isolated piano and the original.
    # Suppress spurious sympathetic harmonics and sustained ensemble pitches.
    if v < 34:
        return False
    phrase = section(t)
    if phrase == 'theme':
        return not (15.2 < t < 15.4 and m == 79 or 186.5 < t < 186.7 and m == 55)
    if phrase == 'riff':
        if m < 71:
            bass = m in (53,55,57) and any(abs(t-at) < .12 for at in DOWNBEATS)
            answer = m == 55 and any(abs(t-at) < .1 for at in (33.65,41.43,49.16,124.65,132.35,140.12))
            return bass or answer
        return not (43.3 < t < 43.5 and m == 71 or 134 < t < 134.2 and m == 83 or
                    154.6 < t < 154.8 and m == 74 or m >= 84 and not (41<t<42 or 132<t<133))
    if phrase == 'octave':
        return v >= 45 and not (58.7 < t < 58.9 and m == 67)
    if phrase == 'outro':
        if 233.8 <= t <= 234.9:
            return False  # no piano attack during the strings' lead-in
        return m >= 59 or m in (41,43,45,53,55,57)
    return True


def transcription():
    raw, pedal = json.loads((WORK/'amt.json').read_bytes())
    # Upper bass octave of A at 223.32 is supported by the isolated AMT.
    # The following F3s repeat the first phrase and show spectral energy at
    # F3; those two are provisional because F2's harmonic also lands there.
    for at, m, vel in [(223.32,57,67),(231.08,53,64),(234.94,53,68)]:
        if not any(n['midi']==m and abs(n['start']-at)<.12 for n in raw):
            raw.append(dict(midi=m,start=at,dur=1.9 if m==57 else 3.8,vel=vel))
    selected = [n for n in raw if piano_attack(n['start'], n['midi'], n['vel'])]
    groups = []
    for n in sorted(selected, key=lambda note: note['start']):
        if not groups or n['start']-groups[-1][0]['start'] > .065:
            groups.append([])
        groups[-1].append(n)
    notes = []
    for group in groups:
        # The same vertical column must stay together when printed.
        t = round(sum(n['start'] for n in group)/len(group), 3)
        bar = max(1, bisect_right(DOWNBEATS,t+.08))
        for n in group:
            m = n['midi']
            notes.append(dict(m=m, t=t, h=hand(t,m), bar=bar, vel=n['vel'],
                              e=min(DURATION, round(t+max(.065,n['dur']),3))))
    notes.sort(key=lambda n:(n['t'],n['h'],n['m']))
    next_hand, after_chord, next_pitch = {}, {}, {}
    for n in reversed(notes):
        t,m,h,bar = n['t'],n['m'],n['h'],n['bar']
        n['e'] = min(n['e'], next_pitch.get(m,DURATION))
        next_pitch[m] = t
        if next_hand.get(h) != t:
            after_chord[h] = next_hand.get(h, DURATION)
            next_hand[h] = t
        end = min(n['e'], after_chord[h])
        bpm = 124 if 25 <= bar <= 43 else 62
        q = (end-t)*bpm/60
        if 25 <= bar <= 38:
            # The dance bass is staccato but still counts for a quarter note.
            q = min(2 if h else 1, (after_chord[h]-t)*bpm/60)
        n['beats'] = min([.25,.5,.75,1,1.5,2,3,meter(bar)], key=lambda x:abs(x-q))
        if bar in (2,6,59) and h and n['m']==76 and n['beats']==4:
            n['beats'] = 3.5  # dotted twice, leaving two sixteenths for the pickup
        if bar == 77 and not h:
            n['beats'] = 4
        # Let the pedal carry the decay while fingers clear the next key.
        release = .025 if end-t < .25 else .045
        n['touch'] = round(max(t+.035, end-release),3)
        assert t < n['touch'] <= n['e'] <= DURATION, n
    pedals = [[n['start'],round(min(DURATION,n['start']+n['dur']),3)]
              for n in pedal if n['dur']>.1 and n['start']<242]
    return notes, pedals


def build():
    if (WORK/'amt.json').exists():
        notes,pedals = transcription()
    else:
        archived = json.loads(OUT.read_bytes())
        notes,pedals = archived['notes'],archived['pedals']
    assert len(HARMONY) == len(DOWNBEATS) == 77
    bars = []
    for i, (downbeat,chords) in enumerate(zip(DOWNBEATS,HARMONY), 1):
        count = meter(i)
        finish = DOWNBEATS[i] if i<len(DOWNBEATS) else 242.71
        width = (finish-downbeat)/(2*count)
        hits = [n['t'] for n in notes if n['bar']==i]
        pulses = []
        for j in range(2*count):
            guess = downbeat+j*width
            near = min(hits,key=lambda x:abs(x-guess),default=guess)
            pulses.append(round(near if abs(near-guess)<width*.32 else guess,3))
        symbols = chords.split()
        harmony = [symbols[min(len(symbols)-1,k//2 if len(symbols)==2 else k)]
                   for k in range(count)]
        at = min([pulses[0],*hits])
        bars.append(dict(bar=i,at=at,meter=f'{count}/4',pulse=pulses,
                         chords=harmony,chordTimes=pulses[::2]))
    for bar in (75,76):
        bars[bar-1]['review'] = '左手先弹低音 F。上方的 F 可能是泛音，谱中的八度是练习建议，可以省去高音。'
    starts = [b['at'] for b in bars]
    ends = starts[1:] + [DURATION]
    assert all(starts[n['bar']-1] <= n['t'] < ends[n['bar']-1] for n in notes)
    assert all(n['t'] < n['touch'] <= n['e'] <= DURATION for n in notes)
    pulses = [at for b in bars for at in b['pulse']]
    assert all(a < b for a,b in zip(pulses,pulses[1:]))
    assert all(left[1] <= right[0] for left,right in zip(pedals,pedals[1:]))
    return dict(title='RADWIMPS · デート《约会》', recording='date', first=1, fifths=0, tonic=0,
                credit=dict(engraving='RADWIMPS · デート · BV1JW411D7rX',
                            source='https://www.bilibili.com/video/BV1JW411D7rX/',
                            license='录音及原视频权利归原权利人',
                            changes='FretGlass · 按混音与分离钢琴整理，分拍、和声、手别和踏板为练习估算'),
                notes=notes, starts=starts, bars=bars, duration=DURATION, pedals=pedals,
                lessons=LESSONS)


if __name__ == '__main__':
    score = build()
    OUT.write_text(json.dumps(score,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(len(score['bars']),'bars,',len(score['notes']),'notes,',len(score['pedals']),'pedals')
