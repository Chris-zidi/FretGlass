"""Audio-led piano draft for Blue Hour (Taisei Iwasaki).

Source is the original OST recording (BV1pg4y1174o, 166.603 s, strings +
keyboard).  Timeline is independent of other takes.
"""
import audiotake

LESSONS = [
    [1, '先听低音，再接上和声', '第 1–3 小节先数「低、轻、轻」。左手低音走 G、F♯、E、D、C、B、A，每个低音只落一次。右手接两次轻和弦，别追着余音重按。'],
    [3, '左手歇两下，右手接住', '从第 2 小节末弹一次 B2。接下来右手轻弹两次 B3、E4、G4，左手放松。到 11.09 秒再落 A2。嫌难先只弹 E4、G4。第 9 小节开头也是这句。'],
    [9, 'Em/B → Am7 → D7 → Gmaj7', '先重复第 3 小节的两次轻和弦，等低音到 A 再换。D7 的三音 F♯ 往上走半音到 G，七音 C 往下走半音到 B。先单弹这两条线，再加左手 A、D、G。'],
    [13, '把伴奏让给弦乐', '第 13–24 小节的织体逐渐变厚。先圈第 13–14 小节，用右手保留最高音，再补低音。录音里叠加的长音未必来自键盘，合手时不必把每层都抓住。'],
    [25, '新段落升高半音', '从第 25 小节的 E♭ 低音听起，第 26 小节进入 A♭、Cm。对照开头的 G、Bm，两组和弦整体升了半音。这里的 A♭ 与面板可能显示的 G♯ 是同一个琴键。'],
    [33, '把尾声弹轻', '先单练第 35 小节，找到高低相隔八度的两个 A♭。两手各弹一个，抬腕放松，听余音消退后再从第 33 小节连过来。'],
]

REVIEW = [[6, 25.374, 58, "keep", "调外音 A#：Gadd9 上下文，局部和弦无支持，待核"],
    [9, 42.005, 58, "keep", "调外音 A#：D7 上下文，局部和弦无支持，待核"],
    [9, 42.005, 73, "keep", "调外音 C#：D7 上下文，局部和弦无支持，待核"],
    [23, 103.825, 37, "keep", "调外音 C#：Dadd9 上下文，局部和弦无支持，待核"],
    [23, 103.825, 49, "keep", "调外音 C#：Dadd9 上下文，局部和弦无支持，待核"],
    [23, 104.948, 73, "keep", "调外音 C#：C 上下文，局部和弦无支持，待核"]]

# Original events remain in notes. These short, recording-specific practice
# choices were checked against the mix, Transkun and repeated phrases.
PRACTICE = []
def phrase(bass_at, bass, first, second, upper, last=None):
    PRACTICE.append((bass_at, [bass], [], '低音单落，先不叠八度'))
    for t, keys in ((first, upper), (second, last or upper)):
        PRACTICE.append((t, [], keys, '原声上声部与 Transkun 对照，低音无清晰独立重击，右手轻接'))

phrase(.430, 55, 1.031, 1.612, [71, 74])
phrase(2.223, 54, 2.776, 3.375, [66, 71, 74])
phrase(3.988, 52, 4.538, 5.159, [71, 74])
phrase(5.765, 50, 6.382, 6.954, [66, 69, 74])
phrase(7.581, 48, 8.146, 8.741, [60, 64, 67])
phrase(9.315, 47, 9.909, 10.487, [59, 64, 67])
phrase(11.090, 45, 11.672, 12.264, [60, 64])
for t, m in [(12.884, 50), (13.476, 52), (14.096, 54)]:
    PRACTICE.append((t, [m], [], 'D、E、F♯ 连到 G。重叠八度难辨，先练低音线'))
phrase(14.703, 55, 15.278, 15.879, [67, 71, 74], [67, 71])
phrase(16.463, 54, 17.030, 17.655, [66, 71, 74], [66, 71])
phrase(18.264, 52, 18.825, 19.406, [71, 74])
phrase(19.995, 50, 20.624, 21.206, [66, 69, 74])
phrase(21.785, 48, 22.352, 22.962, [60, 64, 67], [60, 64])
phrase(23.536, 50, 24.159, 24.766, [62, 66], [62, 66, 69])
# The higher countermelody at 37.857 stays in the source.
for t in (38.424, 39.002):
    PRACTICE.append((t, [], [59, 64, 67], '第 3 小节再现，两次原声与 Transkun 都支持 B3 E4 G4'))

# Mixed string lines are not a single pianist's hands. Keep the phrase,
# not every layer. These are practice choices, not claims of studio fingering.
PRACTICE.extend([
    (30.133, [], [74], '右手从 C6 回 D5，先不叠弦乐及弱低音'),
    (58.114, [62], [74, 83], '弦乐进入，保留 D 与上方 B，左手不追叠层'),
    (58.509, [62], [84], 'C6 短经过音，原声新起峰与 Transkun 相符，替换重复 B5'),
    (58.693, [62], [86], '原声 D4 和 D6 轮廓清楚，七键合奏缩成两条线'),
    (70.516, [57], [78, 81, 84], '去弱 C5 八度，保留 F♯5、A5、C6'),
    (74.609, [66], [74, 84], '叠奏按上下两线，右手取 D5 和 C6，省半音簇'),
    (94.737, [54], [], '低音过渡先留 F♯3，连续叠层不重击'),
    (129.945, [55], [], '左手只落原声和 Transkun 俱有的 G3，不补满和弦'),
    (86.670, [55], [67, 71], '弦乐叠层，取 G3 与上方 G4、B4，不叠三层 E'),
    (112.040, [62, 66], [], '右手高音收尾，左手接 D4、F♯4，不追持续 A4'),
    (123.664, [], [65, 72], 'C5 主线突出，简化为 F4、C5，不压低八度'),
])

# Every replacement outside the original candidate set must match a raw
# model attack plus an explicit observation. None increases the group size.
PROOF = {
    (11.672, 64): 'E4 频带重新增强，下一次和弦重复。取 C4 E4 两音',
    (12.264, 64): '同句第二次 E4 出现，省低八度 E3 层',
    (17.655, 66): 'F♯4 的主峰明显，保留上声部，省底层 F♯3',
    (38.424, 67): 'G4 起音与第 3 小节相同，低 G3 弱',
    (58.509, 84): 'C6 新峰约 -40 dB，前窗低于 -70 dB，接 D6',
}

CHANGES = {
    1: [(0, 'G'), (6, 'Bm/F#'), (12, 'Em7')],
    2: [(0, 'Em7'), (2, 'D'), (8, 'C'), (14, 'Em/B')],
    3: [(0, 'Em/B'), (4, 'Am'), (10, 'D')],
    4: [(0, 'G'), (6, 'Bm/F#'), (12, 'Em7')],
    5: [(0, 'Em7'), (2, 'D'), (8, 'C'), (14, 'D')],
    6: [(0, 'D'), (4, 'G')],
    9: [(0, 'Em/B'), (4, 'Am7'), (10, 'D7')],
}

CFG = dict(
    id='blue-hour', folder='.local-work/blue-hour', job='.local-work/jobs/76ecc4bacf8a3d73ccf4',
    title='Blue Hour · 岩崎太整', label='Blue Hour',
    performer='原声 OST · 开头低音与和弦分练', attribution='岩崎太整《Blue Hour》(2022) First Love 初恋 OST · 录音分手推定',
    url='https://www.bilibili.com/video/BV1pg4y1174o/',
    ticks=16, phase=0.885, end=166.603, fifths=1, tonic=7, start_bpm=50,
    lift_together={t for t, _, _, _ in PRACTICE if t <= 24.766 or t in (38.424, 39.002)},
    chords_per_bar=2, changes=CHANGES, practice=PRACTICE, proof=PROOF, lessons=LESSONS, review=REVIEW,
)

if __name__ == '__main__':
    audiotake.cli(CFG, __doc__)
