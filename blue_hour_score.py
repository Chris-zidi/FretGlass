"""Audio-led piano draft for Blue Hour (Taisei Iwasaki).

Source is the original OST recording (BV1pg4y1174o, 166.603 s, strings +
keyboard).  Timeline is independent of other takes.
"""
import audiotake

LESSONS = [
    [1, 'G 大调主题：纯调内的开场', '第 1-8 小节 G-Bm-D-C 与 Am7 交替，没有一个调外音——First Love OST 的基调就是「干净」。50.7 BPM 很慢，和弦两拍一换，左手跟随 G-B-D-C-A 的根音链，注意和弦之间的连奏感而非断开。'],
    [9, 'Asus4-D7-G 的第一次终止', '第 9-12 小节 Asus4-D7-Gmaj7-Bsus4：D7 的 C# 是推向 G 的导音（第 9 小节 42.0s 处两颗，是全曲少数待核点）；Asus4 的挂留音 D 不经过解决直接进入 D7（D-F#-A），是流行式的「不解决挂留」，弹的时候保持从容。'],
    [13, 'Em 展开段与 Gmaj7 色彩', '第 13-24 小节情绪展开：Bm7-Gsus4、Em7-Gmaj7、Bsus4-Em 交替，全部 G 调内。这一段键盘织体变稀（单音旋律+三度叠置），低音交给弦乐；Gsus4 的 C 音别急着解决，它是 G 大调四级的悬停色。'],
    [25, '整曲升 A♭：转调段的平行结构', '第 25-35 小节整曲结构和弦升半音到 A♭（E♭maj7-A♭-Cm-D♭maj7），与开头的 G-Bm-D-C 完全平行——这是 OST 的经典「升调升一半情绪」手法。全部黑键密集，读谱时以黑键块记忆而非逐音；C 音在 A♭ 调是 III 级，第 34 小节 D♭sus4-C 的半音摩擦是收束前的最后一个张力。'],
    [33, '尾声与弦乐的分工', '第 33-35 小节 G#maj7 收束：键盘只剩中高音块，低音由弦乐长音承担（全曲键盘低音区只有 22 个音）。练的时候想象左手下面还有一条弦乐低音线，音乐才不飘。'],
]

REVIEW = [[6, 25.374, 58, "keep", "调外音 A#：Gadd9 上下文，局部和弦无支持，待核"],
    [9, 42.005, 58, "keep", "调外音 A#：D7 上下文，局部和弦无支持，待核"],
    [9, 42.005, 73, "keep", "调外音 C#：D7 上下文，局部和弦无支持，待核"],
    [23, 103.825, 37, "keep", "调外音 C#：Dadd9 上下文，局部和弦无支持，待核"],
    [23, 103.825, 49, "keep", "调外音 C#：Dadd9 上下文，局部和弦无支持，待核"],
    [23, 104.948, 73, "keep", "调外音 C#：C 上下文，局部和弦无支持，待核"]]

CFG = dict(
    id='blue-hour', folder='.local-work/blue-hour', job='.local-work/jobs/76ecc4bacf8a3d73ccf4',
    title='Blue Hour · 岩崎太整', label='Blue Hour',
    performer='原声 OST 听写初稿 · 弦乐+键盘', attribution='岩崎太整《Blue Hour》(2022) First Love 初恋 OST · 录音分手推定',
    url='https://www.bilibili.com/video/BV1pg4y1174o/',
    ticks=16, phase=0.885, end=166.603, fifths=1, tonic=7, start_bpm=50,
    chords_per_bar=2, lessons=LESSONS, review=REVIEW,
)

if __name__ == '__main__':
    audiotake.cli(CFG, __doc__)
