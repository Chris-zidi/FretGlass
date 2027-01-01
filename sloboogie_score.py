"""Audio-led piano draft for Slow Boogie (スローなブギにしてくれ / I want you).

Source: Bilibili BV1MB4y1578h (南佳孝 original studio recording, 193.050 s).
This is the full-band original -- vocals and vibraphone are present, so the
chart contains the melody line too; the boogie-woogie piano accompaniment is
the point (user sings over it).  Key B major, shuffle grid: 12 pulses per 4/4
bar (k=3 ticks per beat), quarter ~78.3 BPM, phase 0.857 (median residual
0.110 grid units).
"""
import audiotake

LESSONS = [
    [1, '开场 F#9 riff', '全曲的招牌开头：左手 F#2+E3 长音、右手 A#3+G#4+D5 同时砸下，随后 G#2、A#2 半音上行，D#5、F5、G5 一路爬升。这是 V9（F# 系）开场，情绪全在这两拍里，先慢速把 D4–G#4–D5 的同时落手练齐。'],
    [5, '主歌的 boogie 左手型', '左手 E3+B3+E4+G4+B4 一整块 shuffle 长音按两拍，B3 在第 3 格补一下，右手 E7 (G 自然音) 的和弦在全曲反复出现——B 大调布鲁斯的 IV7 声音，不要把 G 弹成 G#。这一小节就是整首弹唱的底盘。'],
    [13, 'A 到 Em7 的低音对话', '第 1–2 拍右手 A#5–B5–C6–D6–D#6 半音级进上行，随后 C#5+A5+E5+A6 四音齐放（A 大三和弦）；第 3 拍左手 E3+B3+D4+G4 接 Em7。上行要匀，别赶。'],
    [24, '桥段全开', '左手 B1+B2、F#1+F#2 大八度每两拍换一次，右手 E5 到 F#6 的密集音簇盖上去；后半 G1+G2 八度连打三下。这是全曲最重的一小节，左手手臂沉下去，右手轻。'],
    [33, '留白小节', '全曲最稀：左手 D#1+D#2 一个八度、C#2+C#3 一个八度，各按三拍多，右手只有一个 D#3 长音。这是设计好的呼吸口，让踏板把泛音放完，不要补音。'],
    [39, '半音下行的低音走线', '左手 A#1→C2→C#2→D#2 一路半音爬（F#7 到 B7 的过渡走线），右手 F4/G#4/B3 的大七度色彩音点缀。低音这条线单独练，手位要提前准备。'],
    [49, '升半音转调段开始', '最后一次副歌整体升半音：B 大调转 C 大调。左手 G1+G2 八度、F#1+F#2 半音下行接 D3，右手 G#5→C5+F5+G5+C6 一串往上翻。从这小节起感觉"变亮了"是正常的，不是错音。'],
    [61, 'C7 尾奏 vamp', '教科书级的 boogie 结尾：左手 C3+E3+Bb3+C4 三连音滚动两小节，右手 Bb4、C5 长音收尾。把 C–E–Bb 这个 C7 骨架滚圆了，整首歌的 boogie 感就到手了。'],
]

REVIEW = [
    [3, 7.458, 96, 'keep', '调外音 C：Em7b5 上下文中的孤立音，与音频核对'],
    [4, 11.752, 103, 'keep', '调外音 G：Emaj7 上下文中的孤立音，与音频核对'],
    [7, 19.636, 72, 'keep', '调外音 C：C#add9 上下文中的孤立音，与音频核对'],
    [8, 22.414, 60, 'keep', '调外音 C：F# 上下文中的孤立音，与音频核对'],
    [13, 38.045, 84, 'keep', '调外音 C：A 上下文中的孤立音，与音频核对'],
    [15, 43.561, 72, 'keep', '调外音 C：G#sus4 上下文中的孤立音，与音频核对'],
    [27, 79.053, 91, 'keep', '调外音 G：Fm7b5 上下文中的孤立音，与音频核对'],
    [31, 93.317, 72, 'keep', '调外音 C：A#7 上下文中的孤立音，与音频核对'],
    [31, 93.538, 72, 'keep', '调外音 C：A#7 上下文中的孤立音，与音频核对'],
    [43, 129.788, 91, 'keep', '调外音 G：C#m 上下文中的孤立音，与音频核对'],
    [44, 130.827, 72, 'keep', '调外音 C：F# 上下文中的孤立音，与音频核对'],
    [45, 135.859, 72, 'keep', '调外音 C：D#add9 上下文中的孤立音，与音频核对'],
    [45, 136.007, 72, 'keep', '调外音 C：D#add9 上下文中的孤立音，与音频核对'],
    [49, 147.927, 79, 'keep', '调外音 G：Dm7 上下文中的孤立音，与音频核对'],
    [50, 150.944, 84, 'keep', '调外音 C：Dsus4 上下文中的孤立音，与音频核对'],
    [51, 154.466, 96, 'keep', '调外音 C：F#7 上下文中的孤立音，与音频核对'],
    [52, 157.511, 91, 'keep', '调外音 G：Bm7b5 上下文中的孤立音，与音频核对'],
    [53, 159.604, 91, 'keep', '调外音 G：Am 上下文中的孤立音，与音频核对'],
    [59, 176.476, 72, 'keep', '调外音 C：Dmaj7 上下文中的孤立音，与音频核对'],
]

# quality.cjs 移腕复核后的练习分手钉法（2027-01-01）
# (起音秒, 左手键, 右手键, 依据)：只改教学编配的双手分配，不动录音候选音。
PRACTICE = [
    (56.6, [64, 76], [], '移腕复核：原「右手 G5/B♭5/E♭6/G6 → E5，157ms」过近，改此分手'),
    (19.166, [59, 61, 68], [75, 80, 82, 87], '移腕复核：原「右手 A♭4 → E♭5/A♭5/B♭5/E♭6，252ms」过近，改此分手'),
]

CFG = dict(
    chord_overrides={52: ['Gadd9', 'Gadd9']},  # Preserve the published label on rebuild.
    id='sloboogie', folder='.local-work/sloboogie', job='.local-work/jobs/047aa235e0eeef2040e6',
    title='スローなブギにしてくれ (I want you)', label='慢布吉',
    performer='南佳孝 原版录音 · 录音听写初稿', attribution='南佳孝 · 录音分手推定',
    url='https://www.bilibili.com/video/BV1MB4y1578h/',
    ticks=12, phase=0.857, end=193.050, fifths=5, tonic=11, start_bpm=60,
    chords_per_bar=2, lessons=LESSONS, review=REVIEW, practice=PRACTICE,
)

if __name__ == '__main__':
    audiotake.cli(CFG)
