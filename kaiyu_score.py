"""Build the reviewed, audio-led piano draft for the 115.728 s OST cut.
Only --media needs the local Bilibili recording. Timeline is independent of other takes.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
from bisect import bisect_right

ROOT = Path(__file__).resolve().parent
FOLDER = ROOT / '.local-work/kaiyu'
SOURCE = 'https://www.bilibili.com/video/BV1Ysj5znEVa/?p=20'
DIGEST = 'f00ee9354bd765ec597425e4a8346d757cd5db50078ab38844d48fba815516d3'
GRID = {}
END, RELEASE = 115.728, 112.49
CHART = ROOT / 'takes/kaiyu.json'

LESSONS = [
    [1, '先唱，再接住同一个音', '首调唱 5、1、5、高音 1。第二个八分音右手弹 1，下一格换左手接这个键，右手跳回 5。先关左手声音试一遍。'],
    [3, '第二遍的短尾巴', '前半和开头一样。第 4 小节最后半拍拆两下，轻弹 5 和高音 1，落到下一小节的 7，别提前抢拍。'],
    [5, '跟着低音往下走', '先单练低音 4 到 3。第 6 小节低音从升 5 往 6 靠拢，再回 5。右手把下行旋律弹得比伴奏稍响。'],
    [7, '悬住，再落稳', '左手先分解，右手留白。第 8 小节后半听低音 5 上面的张力，第 9 小节落低音 1 才放松。'],
    [10, '只换一个内声', '先把第 10、11 小节左手连起来。低音 1 和中间的 4 留在原位，上面唱降 7、6、降 6，听色彩逐渐转暗。'],
    [13, '同一句答低八度', '左手先落，右手等半拍。下一个小节把开头三个旋律音低八度再唱一遍。第 15 小节听低音重复，留足停顿。'],
    [16, '原声里的留白', '对照第 1 小节。第 17、19 小节上方没有听清改编谱的高音跑句，先保留原声的停顿，第 19 小节末再接两个短音。'],
    [21, '准备换到高音区', '第 21 小节后半右手往上走。第 22 小节先单练左手四个十六分音，再合右手。和弦响过后放松移腕。'],
    [23, '同一句，两种结尾', '第 23、24 小节前两拍听右手的长短呼应。第二次到高音 5，接 4、3、1 往下走，单独循环这个尾巴。'],
    [25, '半速拆开快句', '先只听左手，找每拍的低音 4、3、降 3、降 6。每拍分四格，在第 3 拍把两只手慢慢合起来。'],
    [26, '右手冲顶，再留白', '第 26 小节第三拍开始把右手按四个音一组练。最高音是比开头的 1 高两个八度的 1。第 27 小节停下来听余响，等低音重新出现。'],
    [28, '低八度回家', '跟开头比较。旋律往下移了八度，低音由 1 走到 4。最后让低音 1、5 托住上面的 3，等声音自然散掉。'],
]
# These decisions are open to revision. Audio cannot identify the performer's actual hands.
REVIEW = [
    [1, 1.441, 62, 'keep', '前一格同键，按主题的重复起音做交接'],
    [3, 8.910, 62, 'keep', '同键连续，按分手交接处理'],
    [5, 15.54, 69, 'keep', '前一拍余响与新和弦重叠'],
    [9, 32.46, 50, 'omit', '基频变化不足以排除低八度余响'],
    [16, 57.73, 62, 'keep', '同键交接，重音较弱'],
    [18, 65.21, 62, 'keep', '同键交接，重音较弱'],
    [23, 85.09, 69, 'omit', '前音仍在，高次分音未见明确新起音'],
    [29, 107.63, 69, 'omit', '与低音的第四分音重合，独立击键不明'],
]


def read_grid():
    lines = (ROOT/'recipes/kaiyu.txt').read_text(encoding='utf8').splitlines()
    anchors, voices, changes = {}, [[], []], []
    for line in lines:
        if not line or line.startswith('#'):
            continue
        harmony, *cells = line.split()
        assert len(cells) == 8, line
        base = 16 * len(changes)
        changes.append([])
        for name in harmony.split('|'):
            symbol, _, cell = name.partition('@')
            changes[-1].append((base + 2 * int(cell or 0), symbol))
        for col, cell in enumerate(cells):
            attacks = cell.split(',')
            assert len(attacks) <= 2
            for sub, attack in enumerate(attacks):
                if attack == '-':
                    continue
                tick = base + 2 * col + sub
                time, parts = attack.split(':')
                anchors[tick] = float(time)
                left, right = parts.split('/')
                for hand, group in enumerate((left, right)):
                    if group:
                        keys, _, cap = group.partition('~')
                        voices[hand].append((tick, list(map(int, keys.split('+'))), int(cap or 16)))
    assert len(changes) == 29
    last = len(changes) * 16
    anchors[last] = RELEASE
    # Interpolate empty subdivisions only. Every sounded onset is an audio anchor.
    times = [None] * (last + 1)
    for lo, hi in zip(anchors, list(anchors)[1:]):
        for tick in range(lo, hi):
            times[tick] = round(anchors[lo] + (anchors[hi] - anchors[lo]) * (tick-lo)/(hi-lo), 3)
    times[-1] = RELEASE
    assert all(b > a for a, b in zip(times, times[1:]))
    GRID.clear()
    GRID.update({t: k for k, t in enumerate(times)})
    return times, voices, changes


def build():
    times, voices, changes = read_grid()
    bars, notes = [], []
    for i, row in enumerate(changes):
        base = i * 16
        bars.append(dict(bar=i+1, at=times[base], meter='4/4', pulse=times[base:base+16:2],
                         chords=[c for k,c in row], chordTimes=[times[k] for k,c in row]))
    for hand, groups in enumerate(voices):
        for i, (tick, keys, cap) in enumerate(groups):
            bar = tick // 16 + 1
            nxt = groups[i+1] if i+1 < len(groups) else (bar*16, keys, 0)
            end = min(nxt[0], tick+cap, bar*16)
            assert len(keys) == len(set(keys)) <= 5 and max(keys)-min(keys) <= 12
            t, e = times[tick], times[end]
            # Move before the next leap. The pedal sustains sound after finger release.
            leap = max(max(nxt[1])-min(keys), max(keys)-min(nxt[1]))
            gap = .13 if leap > 12 else .055 if leap >= 9 else .026
            touch = round(min(e, t+3.65, max(t+.08, times[nxt[0]]-gap)), 3)
            for key in keys:
                vel = (67 if hand and key == max(keys) else 52) + (6 if 21 <= bar <= 26 else 0)
                n = dict(t=t,e=e,touch=touch,h=hand,m=key,bar=bar,beats=(end-tick)/4,vel=vel)
                if key % 12 == 10 and bar not in (6,21):
                    n['spell'] = 'B♭'
                notes.append(n)
    notes.sort(key=lambda n:(n['t'],n['m']))
    last = {}
    for n in notes:
        assert n['t'] < n['touch'] <= n['e'] <= END and last.get(n['m'],0) <= n['t'], n
        last[n['m']] = n['e']
    # Approximate changes where the bass/harmony turns. Allow silence to breathe.
    swaps = [t for b in bars if b['bar'] != 27 for t in b['chordTimes']]
    release = {15:55.95, 22:82.38, 27:101.33, 29:RELEASE}
    starts = [b['at'] for b in bars]
    pedals = []
    for a, b in zip(swaps, swaps[1:]+[RELEASE]):
        stop = min(b + .018, release.get(bisect_right(starts,b-.03), b+.018))
        pedals.append([round(a+.081,3),round(stop,3)])
    for bar,t,m,choice,_ in REVIEW:
        assert any(n['bar']==bar and n['t']==t and n['m']==m for n in notes) == (choice=='keep')
    info = dict(performer='《终将成为你》原声 · 听写初稿', original='performance.m4a',
                url=SOURCE, group='kaiyu', label='回遊する想い', hasHands=False,
                studyUrl='https://sheet.host/sheet/lqAnVa', studyLabel='改编谱参考 ↗',
                review=len(REVIEW), attribution='大島ミチル · 录音分手推定')
    return dict(title='回遊する想い · 终将成为你', recording='kaiyu', take=info, first=1,
                fifths=2, tonic=2, notes=notes, starts=starts, bars=bars, duration=END,
                pedals=pedals, lessons=LESSONS)

def media():
    src = FOLDER/'recording/kaiyu.m4a'
    if hashlib.sha256(src.read_bytes()).hexdigest() != DIGEST:
        raise ValueError('Unexpected recording. Check the version before reusing these times.')
    shutil.copyfile(src, FOLDER/'performance.m4a')
    for name, args in [('piano.wav', ['-c:a','pcm_s16le']),
                       ('piano-c.mp3', ['-af','rubberband=pitch=0.890898718:transients=crisp:pitchq=quality','-b:a','192k'])]:
        subprocess.run(['ffmpeg','-nostdin','-y','-v','error','-i',str(src),'-vn',
                        '-ar','44100','-ac','2',*args,str(FOLDER/name)],check=True)
    from classical_stems import render
    render('kaiyu')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--media', action='store_true', help='Render local stems from the pinned cut')
    parser.add_argument('--check', action='store_true', help='Compare chart without rewriting it')
    args = parser.parse_args()
    chart = build()
    payload = (json.dumps(chart,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    if args.check:
        assert CHART.read_bytes() == payload, 'Run kaiyu_score.py to rebuild the draft'
    elif not CHART.exists() or CHART.read_bytes() != payload:
        CHART.write_bytes(payload)
    print(len(chart['bars']), 'bars,',len(chart['notes']),'notes,',
          len({n['t'] for n in chart['notes']}),'attacks,',len(REVIEW),'review positions', flush=True)
    if args.media:
        media()
