"""Audio-led piano draft for the Sparkle (火花) cover performed by Lazypianist.

Input is the local dual-model transcription of the Bilibili recording
(BV11Y4y1E7th, 372.906 s): ByteDance piano transcription plus Transkun, with
hand separation from the cost split of arrange.py.  The performance sits on a
triplet-eighth pulse (12 per 4/4 bar, ~123 BPM), so every bar carries 12 pulses.
Only --media reads the local recording.  Timeline is independent of other takes.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np

ROOT = Path(__file__).resolve().parent
FOLDER = ROOT / '.local-work/huohua'
JOB = ROOT / '.local-work/jobs/5ff872c11459c0e2c6f4'
SOURCE = 'https://www.bilibili.com/video/BV11Y4y1E7th/'
CHART = ROOT / 'takes/huohua.json'
TICKS, PHASE = 12, 0.777
END = 372.906
SPELL = {10: 'A#'}

LESSONS = [
    [1, '三连音分解的第一格', '先只弹右手：B4–C♯5–F♯5 三个音一组，一拍一组，每小节四组。左手只在第 1、3 拍落 D♯3、D♯4，不跟着右手每个音走。'],
    [9, '左手加入八度', '从第 9 小节起左手换成 D♯2+D♯3 的八度，再随小节走到 E、F♯。先单练八度落点，再合右手；八度要同起同落。'],
    [17, '左手从单音变三声部', '第 17 小节左手在第一拍弹 B2–F♯3，随后用 D♯4、C♯4 连续补拍，右手仍维持 B–C♯–F♯ 三连音。先只听左手。'],
    [37, '右手升八度', '第 37 小节起右手把旋律抬高八度（C♯5+C♯6、B4+B5），左手在低音区铺底。先弹八度里的下音，再加高音。'],
    [65, '高音区的留白', '第 65 小节只有三个高音 B6–C♯7–F♯7，接着停住。别补伴奏，按谱让这些音自然衰减，第 66 小节旋律重新在 D♯5 上起来。'],
    [81, '合唱段织体变厚', '第 81 小节起左手 F♯2+F♯3 八度支撑，右手从 C♯5 向上展开到 B6。先分手，再把右手的分解按三连音分组。'],
    [92, '左手低音跑动', '第 92–93 小节左手在低音区连续跑动（A2–B3–C♯4–E4–G♯1…），右手只留 B4 长音。先把左手当旋律练，右手按住不松。'],
    [113, '左手休止的倒序分解', '第 113、115、117 小节左手完全休止，右手回到 B–C♯–F♯ 的三连音，但顺序是 F♯5–B4–C♯5，别弹成开头的 B–C♯–F♯。'],
    [121, '整小节留白', '第 121 小节没有任何音，是乐句之间的呼吸。数满四拍再进第 122 小节：左手 B3–D♯4，右手从 B4 起。'],
    [143, '左手分解铺底', '第 143 小节左手 F♯3–B3–C♯4 分解循环，右手 F♯4 单线条旋律。先练左手循环，再把右手旋律唱出来加进去。'],
    [165, '高潮的八度齐奏', '第 165 小节右手出现 C♯5+C♯6、D♯5+D♯6 的八度，左手低音同步加厚。先慢速对齐八度，再逐渐加速。'],
    [174, '尾奏回到分解', '第 174 小节回到开头的音型，但换到中音区 B3–C♯4–F♯4，比第 1 小节低一个八度，落键更轻。'],
    [186, '最后一个和弦', '第 186 小节末尾接第 187 小节的高音 D♯6–B6 与 F♯6–C♯7 收束。踏板踩住让泛音散开，等声音自然消失再松手。'],
]
# [bar, sec, midi, decision, reason].  Only single-model notes and the
# chromatic chords were re-opened; everything else follows both models.
REVIEW = [
    [21, 43.501, 71, 'keep', '仅主模型检出（Transkun、左右声道均未报）；同小节同型三连音逐拍重复，保留'],
    [26, 53.178, 70, 'keep', '仅主模型检出；位于 B 三连音分解的弱拍，保留'],
    [44, 86.398, 54, 'keep', '仅主模型检出，低音区短音；与相邻小节同拍位，保留'],
    [48, 93.558, 54, 'keep', '仅主模型检出；紧接第 47 小节末同音，左手八度型延续，保留'],
    [90, 176.648, 45, 'keep', '调外 A 大三和弦整组（A–C♯–E）出现，判为借用和弦，三路一致，保留'],
    [93, 181.839, 70, 'keep', '仅主模型检出，长音 1.4 拍；高声部线条连贯，保留'],
    [97, 189.069, 43, 'keep', '调外 G 大三和弦整组，判为借用和弦，保留'],
    [100, 195.767, 65, 'keep', '调外 F 大三和弦整组，判为借用和弦，保留'],
    [153, 297.955, 70, 'keep', '仅主模型检出，力度 82 的长音；高音区属音，保留'],
    [65, 125.793, 95, 'keep', '第 65 小节高音区只有 B6–C♯7–F♯7 三个长音，按模型 3.7 拍时值保留'],
]

# quality.cjs 移腕复核后的练习分手钉法（2027-01-01）
# (起音秒, 左手键, 右手键, 依据)：只改教学编配的双手分配，不动录音候选音。
PRACTICE = [
    (123.764, [], [59, 61, 66, 71], '移腕复核：原「右手 F♯5 → F♯4/B4，104ms」过近，改此分手'),
    (69.617, [61, 66], [71], '移腕复核：原「右手 F♯5 → F♯4/B4，127ms」过近，改此分手'),
    (294.666, [], [58], '移腕复核：原「左手 F♯2/B♭2/C♯3/F♯3 → B♭3，141ms」过近，改此分手'),
    (324.68, [], [59, 71], '移腕复核：原「右手 B5 → B4，140ms」过近，改此分手'),
    (316.033, [54, 59, 61], [66], '移腕复核：原「左手 F♯1/F♯2 → F♯3/B3，482ms」过近，改此分手'),
    (355.344, [51, 61], [71], '移腕复核：原「左手 B1/F♯2 → E♭3，207ms」过近，改此分手'),
    (306.38, [55, 58], [63], '移腕复核：原「左手 G1/G2 → G3/B♭3/E♭4，525ms」过近，改此分手'),
    (309.632, [56, 59, 64], [68, 71, 76], '移腕复核：原「左手 E1/E2 → A♭3/B3，546ms」过近，改此分手'),
    (302.917, [40, 44], [64], '七键齐落复听：只留 E2+G♯2 与上方 E4 三键骨架（E 大三和弦）；E3 双模型仍 −61dB，B2/E3/G♯3/B3 让位给踏板与弱内声'),
]

PC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), 'maj7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10),
        '7': (0, 4, 7, 10), 'm7b5': (0, 3, 6, 10)}
TEMPL = {q: np.array([1.0 if i in t else 0.0 for i in range(12)]) for q, t in QUAL.items()}


def read_ticks():
    beats = np.load(FOLDER / 'beats.npy')
    raw = json.loads((JOB / 'practice.json').read_bytes())
    ons = np.array(sorted({n['t'] for n in raw}))

    def bpos(t):
        i = int(np.searchsorted(beats, t)) - 1
        if i < 0:
            return (t - beats[0]) / (beats[1] - beats[0])
        if i >= len(beats) - 1:
            return (len(beats) - 1) + (t - beats[-1]) / (beats[-1] - beats[-2])
        return i + (t - beats[i]) / (beats[i + 1] - beats[i])

    tick = np.round(3 * np.array([bpos(t) for t in ons]) - PHASE + 1).astype(int)
    assert tick[0] == 0
    n = int(tick[-1]) + 1
    first = {}
    for t, k in zip(ons, tick):
        first.setdefault(k, []).append(t)
    T = np.full(n, np.nan)
    for k, v in first.items():
        T[k] = float(np.mean(v))
    known = np.where(~np.isnan(T))[0]
    T = np.interp(np.arange(n), known, T[known])
    bars = (n + TICKS - 1) // TICKS
    extra = bars * TICKS + 1 - n
    if extra:
        step = T[-1] - T[-2]
        T = np.concatenate([T, T[-1] + step * np.arange(1, extra + 1)])
    return raw, ons, tick, T, bars


def chord_of(notes):
    if not notes:
        return None
    v = np.zeros(12)
    bass = None
    for n in notes:
        v[n['m'] % 12] += min(max(n['e'] - n['t'], 0.05), 0.7) + 0.12
        if bass is None or n['m'] < bass:
            bass = n['m']
    v /= v.sum()
    best = None
    for root in range(12):
        rot = np.roll(v, -root)
        for q, tp in TEMPL.items():
            sc = float(rot @ tp) / np.sqrt(tp.sum())
            bp = bass % 12
            if bp == root:
                sc += 0.03
            elif (bp - root) % 12 in (3, 4, 7):
                sc += 0.012
            if best is None or sc > best[0]:
                best = (sc, PC[root] + q)
    return best[1]


def build():
    raw, ons, tick, T, nbars = read_ticks()
    # --- notes on the tick grid -------------------------------------------------
    tick_of = {float(t): int(k) for t, k in zip(ons, tick)}
    notes = []
    for n in raw:
        k = tick_of[float(n['t'])]
        notes.append(dict(tick=k, m=n['m'], h=n['h'], vel=n['vel'], raw_t=n['t']))
    # --- sustain: each hand's chord rings to its next attack or the bar line ----
    by_hand = {0: {}, 1: {}}
    for n in notes:
        by_hand[n['h']].setdefault(n['tick'], []).append(n)
    out = []
    for h, groups in by_hand.items():
        ticks = sorted(groups)
        for i, k in enumerate(ticks):
            ns = groups[k]
            nxt = ticks[i + 1] if i + 1 < len(ticks) else None
            end_tick = min(nxt if nxt is not None else (k // TICKS + 1) * TICKS, k + TICKS, (k // TICKS + 1) * TICKS)
            t, e = float(T[k]), float(T[end_tick])
            keys = [x['m'] for x in ns]
            if nxt is None:
                gap = 0.026
            else:
                nxt_keys = [x['m'] for x in groups[nxt]]
                leap = max(max(nxt_keys) - min(keys), max(keys) - min(nxt_keys))
                gap = 0.13 if leap > 12 else 0.055 if leap >= 9 else 0.026
            next_t = float(T[nxt]) if nxt is not None else float(T[end_tick])
            touch = round(min(e, t + 3.65, max(t + 0.08, next_t - gap)), 3)
            for x in ns:
                n = dict(t=round(t, 3), e=round(e, 3), touch=touch, h=h, m=x['m'],
                         bar=k // TICKS + 1, beats=round((end_tick - k) / 3, 3),
                         vel=max(36, min(100, int(x['vel']))))
                out.append(n)
    out.sort(key=lambda x: (x['t'], x['m'], x['h']))
    # --- bars -------------------------------------------------------------------
    bars = []
    for b in range(nbars):
        base = b * TICKS
        row = dict(bar=b + 1, at=round(float(T[base]), 3), meter='4/4',
                   pulse=[round(float(v), 3) for v in T[base:base + TICKS]])
        mid = float(T[base + TICKS // 2])
        first = [n for n in out if n['bar'] == b + 1 and n['t'] < mid - 1e-6]
        second = [n for n in out if n['bar'] == b + 1 and n['t'] >= mid - 1e-6]
        c1 = chord_of(first) or chord_of(second) or 'B'
        c2 = chord_of(second) or c1
        row['chords'] = [c1, c2]
        row['chordTimes'] = [round(float(T[base]), 3), round(mid, 3)]
        bars.append(row)
    # --- pedal (model estimate) -------------------------------------------------
    small = json.loads((JOB / '.local-work/small.json').read_bytes())
    ped = []
    for p in small[1]:
        a, b = float(p['start']), float(p['start'] + p['dur'])
        if b - a < 0.12:
            continue
        ped.append([round(max(0.0, a), 3), round(min(b, END), 3)])
    # --- sanity -----------------------------------------------------------------
    last = {}
    for n in out:
        assert 0 < n['t'] < n['touch'] <= n['e'] <= END + 1e-6, n
        assert last.get((n['h'], n['m']), 0) <= n['t'] + 1e-6, n
        last[(n['h'], n['m'])] = n['e']
    for b in bars:
        assert len(b['pulse']) == TICKS and all(x < y for x, y in zip(b['pulse'], b['pulse'][1:])), b['bar']
        assert b['chordTimes'][0] < b['chordTimes'][1]
    for bar, t, m, choice, _ in REVIEW:
        hit = any(n['bar'] == bar and n['t'] == t and n['m'] == m for n in out)
        assert hit == (choice == 'keep'), (bar, t, m)
    info = dict(performer='Lazypianist 钢琴改编 · 录音听写初稿', original='performance.m4a',
                url=SOURCE, group='huohua', label='火花', hasHands=False,
                review=len(REVIEW), attribution='RADWIMPS · 录音分手推定')
    chart = dict(title='火花 Sparkle · 你的名字。', recording='huohua', take=info, first=1,
                 fifths=5, tonic=11, notes=out, starts=[b['at'] for b in bars],
                 bars=bars, duration=END, pedals=ped, lessons=LESSONS)
    if PRACTICE:
        attacks = {n['t'] for n in out}
        pins = []
        for t, left, right, reason in PRACTICE:
            if t not in attacks or not reason.strip() or not (left or right):
                raise ValueError(f'Invalid practice group {t}')
            pins.append(dict(t=t, left=list(left), right=list(right), reason=reason))
        chart['practice'] = pins
    return chart


def media():
    src = FOLDER / 'recording/huohua.m4a'
    assert src.exists(), 'place the local recording first'
    dst = FOLDER / 'performance.m4a'
    if not dst.exists() or src.read_bytes() != dst.read_bytes():
        dst.write_bytes(src.read_bytes())
    if not (FOLDER / 'piano.wav').exists():
        subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', str(src), '-vn',
                        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', str(FOLDER / 'piano.wav')], check=True)
    if not (FOLDER / 'piano-c.mp3').exists():
        subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', str(src), '-vn',
                        '-ar', '44100', '-ac', '2', '-af', 'rubberband=pitch=1.059463094:transients=crisp:pitchq=quality',
                        '-b:a', '192k', str(FOLDER / 'piano-c.mp3')], check=True)
    from classical_stems import render
    render('huohua')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--media', action='store_true', help='Render local stems from the pinned recording')
    parser.add_argument('--check', action='store_true', help='Compare chart without rewriting it')
    args = parser.parse_args()
    chart = build()
    payload = (json.dumps(chart, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
    if args.check:
        assert CHART.exists() and CHART.read_bytes() == payload, 'Run huohua_score.py to rebuild the draft'
    elif not CHART.exists() or CHART.read_bytes() != payload:
        CHART.write_bytes(payload)
    ns = chart['notes']
    print(len(chart['bars']), 'bars,', len(ns), 'notes,', len({n['t'] for n in ns}), 'attacks,',
          len(REVIEW), 'review positions', flush=True)
    if args.media:
        media()
