"""Build and verify the 65 BPM two-hand piano reduction of Seria's Inn (Gate New).

python -B -X utf8 seria_gate_new_score.py          # write the chart
python -B -X utf8 seria_gate_new_score.py --check  # compare every field, no media needed
Use --media with the local audio environment to rebuild +4 and both listening modes.
"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SONG = 'seria-gate-new'
FOLDER = ROOT / '.local-work' / SONG
SCORE = ROOT / 'takes' / (SONG + '.json')
RECIPE = ROOT / 'recipes' / (SONG + '.txt')
START, END, BPM, TICKS = 0.060, 103.421, 65, 16
TONIC = 8  # A flat is the teaching tonic. Practice in C is four semitones higher.

LESSONS = [
    [1, '先唱开头两小节', '乐队版改成双手练习。左手只弹每小节第一、三拍的低音，右手先唱开头的 F、A♭ 到 C。唱顺后补左手第二、四拍，力度轻一层。'],
    [3, '悬挂的音往下落', '第 3 小节右手从双音走向高处，手腕先靠过去。第 4 小节左手落 E♭，听右手 A♭ 在第二拍落到 G，紧张感在这里松开。'],
    [5, '同样的节奏，低音换了', '循环第 5 至 7 小节。左手先连 D♭、C、D♭ 三个落点，再填每拍的回应。右手两个紧挨的短音轻轻带过，不要把左手也带快。'],
    [8, '换低音前先松开', '第 7 小节末左手弹完 A♭ 就松手，整只手向左移到 F。先只练跨小节这两音，再加上右手的 B♭、A♭、B♭。'],
    [9, '把问题交给下一句', '第 9 小节第三拍，左手落 C，右手也到 C。之后右手 G、A♭、G、E♭ 是连着的一句，练到右手加速时左手仍走稳四拍。'],
    [11, '听见半音上行', '先弹第 11 小节第三拍的左手 D，再接第 12 小节开头的 E♭。把这两个落点串起来，再补中间的 F。'],
    [13, '主题回来，结尾不同', '对照第 1 和第 13 小节。第二遍末拍要接到 F。到第 14 小节，右手高处的 E♭ 弹完便松，往左移腕迎接下一小节的 D♭。'],
    [15, '听一次回家', '左手跟着 B♭、E♭、A♭ 走，听二级到五级再到一级。第 16 小节刚到家，后半小节又换了和弦，手指松开，准备下一句。'],
    [17, '让低音带路', '第 17 小节低音 D、D♭ 接到第 18 小节的 C。先只弹这三级台阶，再接 E 到 F，听半音怎么把下一拍托起来。'],
    [19, '接住吉他的入口', '第 20 小节左手按四拍下行再折回，右手末拍先走到 C，手腕向高音区移。第 21 小节第一拍要让高音唱出来。'],
    [21, '吉他接过旋律', '右手替吉他唱 F 到 E，每个音两拍，接 B♭ 再回 A♭。左手第一拍落 D，第三拍降半音。先练长音中换低音，别跟着吉他揉弦重复敲键。'],
    [22, '把弱起接进下一句', '左手低音 C、B、B♭ 逐步下行。右手高处的 A♭ 弹完先移腕，回到低一组的 A♭，用很短的 B♭ 把下一小节的 C 带出来。'],
    [23, '短句和长音分开练', '先唱 C、D♭、C，落在 A♭ 上停一停。右手末尾的 F、A♭、B♭ 轻轻带过，接第 24 小节四个落点 F、E♭、D、E♭。'],
    [25, '先哼高音，再补低音', '右手从 C 上到 G，听 A♭、F、G 怎么回答。第 26 小节先慢练 F、E♭、D、C，再移腕接高处的 A♭。滑音取主要落点，八度按易弹版处理。'],
    [27, '弯音只取落点', '右手唱 C、B♭、A♭ 再落到 F，低音按 B♭、C、D♭、D 上行。吉他揉动时右手留住 B♭，别把波动弹成一串半音。'],
    [28, '交给低音收尾', '右手 B♭ 保持一拍半，左手换到 E♭ 和 G 时松开右手。高处还有一线余音，暂不加键。听低音延续，循环回第一小节。'],
]

# Recording observations use seconds, independent of the simplified piano grid.
# "open" is a question for a future listening pass, not a claimed error rate.
REVIEW = [
    [21, 73.91, 77, 'keep', '分轨可听到吉他长音。右手取 F，钢琴声部变轻时仍要接主句。'],
    [22, 81.22, 70, 'keep', '下一句的弱起提前到小节线前，留出移腕再落键的时间。'],
    [23, 82.69, 68, 'keep', '长音有揉动，保留 A♭，不按每个频率峰重复触键。'],
    [25, 88.62, 73, 'omit', '很短的上方倚音在简编中并入 C。'],
    [26, 92.37, 78, 'omit', '下滑只保留 F 到 E♭ 的方向，略去滑过的中间音。'],
    [26, 93.81, 80, 'open', '多个八度的峰重叠。教学版右手暂取 A♭，原声八度待核。'],
    [27, 97.10, 83, 'omit', '吉他揉动逼近 B，不足以确认另一次拨弦，钢琴保持 B♭。'],
    [28, 101.16, 85, 'open', '高频与低八度的泛音重叠，独立起音未确认，教学版略去。'],
]


def seconds(tick):
    return min(END, round(START + tick * 15 / BPM, 3))


def parse_column(field):
    pairs = [(int(k), value) for k, value in (s.split(':') for s in field.split())]
    ticks = [k for k, _ in pairs]
    if not ticks or ticks != sorted(set(ticks)) or not 0 <= ticks[0] <= ticks[-1] < TICKS:
        raise ValueError(f'Invalid or duplicate sixteenth in {field!r}')
    return pairs


def attacks(column, base):
    for tick, value in parse_column(column):
        notes, _, limit = value.partition('/')
        pitches, _, override = notes.partition('@')
        keys = [int(k) for k in pitches.split('+')]
        at = float(override) if override else seconds(base + tick)
        stop = tick + int(limit) if limit else TICKS
        if not seconds(base + tick) <= at < seconds(base + tick + 1) or not tick < stop <= TICKS:
            raise ValueError(f'Invalid pickup or release in {value}')
        if keys != sorted(set(keys)) or len(keys) > 3 or keys[-1] - keys[0] > 10:
            raise ValueError(f'Check hand span in {value}')
        yield base + tick, at, keys, base + stop


def hand_notes(groups, hand):
    for i, (q, t, keys, stop) in enumerate(groups):
        nxt, next_at, next_keys, _ = groups[i + 1] if i + 1 < len(groups) else (stop, END, keys, stop)
        # Leave the wrist time to travel. Never hold a silent key to mimic guitar reverb.
        leap = max(abs(a - b) for a in keys for b in next_keys)
        gap = .18 if leap > 10 else .095 if leap >= 7 else .032
        end = min(next_at, seconds(stop))
        touch = round(min(end - .016, next_at - gap), 3)
        if touch - t < .075:
            raise ValueError(f'Not enough travel time at {t}, adjust the arrangement')
        velocity = (59 if hand == 0 else 76) + (5 if q % 8 == 0 else -4 if q % 4 else 0)
        for m in keys:
            yield dict(t=t, e=end, touch=touch, h=hand, m=m, bar=q // TICKS + 1,
                       beats=(min(nxt, stop) - q) / 4, vel=velocity)


def build():
    bars, hands = [], [[], []]
    for raw in RECIPE.read_text(encoding='utf-8-sig').splitlines():
        line = raw.partition('# ')[0].strip()
        if not line:
            continue
        chord_field, left, right = line.split('|')
        base = len(bars) * TICKS
        chord_pairs = parse_column(chord_field)
        if chord_pairs[0][0] != 0:
            raise ValueError(f'Bar {len(bars)+1} needs a downbeat chord')
        pulse = [seconds(base + i) for i in range(TICKS)]
        bars.append(dict(bar=len(bars)+1, at=pulse[0], meter='4/4', pulse=pulse,
                         chords=[ch for _, ch in chord_pairs],
                         chordTimes=[pulse[i] for i, _ in chord_pairs]))
        for h, column in enumerate([left, right]):
            hands[h].extend(attacks(column, base))

    if len(bars) != 28 or not bars[-1]['pulse'][-1] < END == seconds(28 * TICKS):
        raise ValueError('Check the pinned 28-bar recording and tempo')
    notes = sorted([n for h, groups in enumerate(hands) for n in hand_notes(groups, h)],
                   key=lambda n: (n['t'], n['m']))
    # Compare the whole sounding interval, including keys held over a later attack.
    active = []
    for n in notes:
        active = [a for a in active if a['touch'] > n['t']]
        active.append(n)
        if max((a['m'] for a in active if not a['h']), default=0) >= min(
                (a['m'] for a in active if a['h']), default=128):
            raise ValueError(f"Hands would cross at {n['t']}")
    reviews = [dict(bar=b, at=t, m=m, decision=d, reason=why) for b, t, m, d, why in REVIEW]
    info = dict(performer='DNF OST Gate New · 乐队原声 · 钢琴简编', original='performance.m4a',
                url='https://www.bilibili.com/video/BV1ve411174W/', group=SONG, label='赛丽亚旅馆',
                hasHands=False, review=sum(r['decision'] == 'open' for r in reviews), reviewedKeys=reviews,
                attribution='Neople 地下城与勇士 · 右手代奏主句，分手与和声为教学建议',
                layout=dict(raw=1010, moved=0, omitted=0, mode='band'))
    return dict(title='赛丽亚的旅馆 · ACT.5-大转移前', recording=SONG, take=info, first=1,
                fifths=-4, tonic=TONIC, notes=notes, starts=[b['at'] for b in bars],
                bars=bars, duration=END, pedals=[], lessons=LESSONS)


def media():
    from classical_stems import render
    from split_hands import shift_c
    import subprocess

    source = FOLDER / 'performance.m4a'
    wav = FOLDER / 'piano.wav'
    if not source.is_file():
        raise FileNotFoundError(source)
    if not wav.exists() or wav.stat().st_mtime < source.stat().st_mtime:
        subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-i', source,
                        '-vn', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', wav], check=True)
    shift_c(wav, FOLDER / 'piano-c.mp3', 12 - TONIC)
    render(SONG, force=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compare the complete published practice take')
    parser.add_argument('--media', action='store_true', help='Regenerate local listening tracks and C copy')
    args = parser.parse_args()
    chart = build()
    payload = (json.dumps(chart, ensure_ascii=False, separators=(',', ':')) + '\n').encode()
    if args.check:
        if not SCORE.is_file() or SCORE.read_bytes() != payload:
            raise SystemExit('Chart differs. Run seria_gate_new_score.py to rebuild.')
    elif not SCORE.is_file() or SCORE.read_bytes() != payload:
        SCORE.write_bytes(payload)
    print(len(chart['bars']), 'bars,', len(chart['notes']), 'notes,', chart['take']['review'],
          'open points, band reduction', flush=True)
    if args.media:
        media()

