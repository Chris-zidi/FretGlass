"""Audio-led piano draft for Seria's Inn Gate New (赛丽亚的旅馆 ACT.5-大转移前), DNF OST.

Input is the local dual-model transcription of the Bilibili recording
(BV1ve411174W, 103.421 s, official OST track "Gate New" from the 2023 album
旅途的回响:DNF原声精选专辑, restored/remastered): ByteDance piano
transcription plus Transkun, with hand separation from the cost split of
arrange.py.  The BGM itself is a piano piece; timeline is independent of
other takes.
"""
import audiotake

LESSONS = [
    [1, '引子的琶音花火', '第 1 小节开头 D♭4–F4–A♭4–F5 四音齐起，随后 A♭3、C4–F4–A♭4–C5 一组一组向下又向上铺开，最后一路冲到 C7 附近的高音区。这里是引子的自由花火，跟着音频的呼吸弹，先把每一组琶音分手练圆。'],
    [3, '引子的大和弦与高音应答', '第 3 小节左手 B♭2+F3+B♭3+D♭4+F4 与右手 D♭5、F5 同起，随后 C5、C♯5（记谱 D♭5）高音应答；第 4 小节 E♭3+A♭3+E♭4+A♭4+E♭5 琶音安静下来，为主题让路。大和弦要齐，高音轻点即止。'],
    [5, '主题的循环琶音织体', '第 5 小节起是全曲的招牌织体：左手 A♭3–B♭3–D♭4–E♭4 四个音循环滚动（第 5–8 小节几乎不停），右手偶尔在 D♭6/G♯6 点一下高音。左手单独当音型练到不用看，右手只管在拍点上说话。'],
    [6, '低音落地与旋律对答', '第 6 小节开头 C2+C3 两个八度低音落下，琶音继续；第 19–21 拍附近 G4 与 A♭4/B♭4 对答。低音落下去后靠踏板延住，手不要跟着乱动。'],
    [7, 'D♭ 段的滚动态', '第 7 小节左手 D♭3–F3–A♭3–D♭4 换了颜色，密度最大（一拍之内琶音不停）；第 25 拍起 C♯2/D♯2 低音一步一步换。这一小节是织体最满的地方，慢练时先保证每个音都在拍点上。'],
    [9, 'A♭ 段的上行对答', '第 9 小节琶音从 A♭3+C4+D♭4+F4 上行，与 G♯4 应答；第 31 拍附近 C4+D♭4+F4 三音上行三次。右手旋律藏在琶音的上端音里，弹的时候让每组最高的音亮一点。'],
    [12, '高潮的八度低音', '第 12 小节开头 E♭1+E♭2 两个八度一起落地（全曲最低点），琶音在高音区继续；第 43 拍 D2 再落一次。低音用大臂重量送下去，琶音保持轻。'],
    [13, 'D♭maj7 的亮色', '第 13 小节 C5 高音亮出来，琶音围绕 D♭maj7（D♭–F–A♭–C）展开；第 46 拍起 E♭3+F3+B♭3+D♭4 换回主色。C5 是这一段的眼睛，别被琶音淹没。'],
    [16, '降六度的色彩音', '第 16 小节第二拍出现 F♯4（谱上的调外音，E♭ 的降六度色彩），与 A♭4/D♭5 挤在同一拍；第 56 拍 G♯2 低音、第 57 拍 G♯2+G♯3 八度。F♯ 别弹成 F，这个半音就是这一段的酸味。'],
    [18, 'E 低音的半音滑进', '第 18 小节开头 G3+B♭3+E♭4+G4 的 E♭ 和弦，第 63 拍附近 E2+E3+G3+B♭3 —— 低音滑到 E 自然音（调外的半音点缀），随后回 A♭3+C4 继续琶音。低音的滑进要听到「经过」的感觉，不停留。'],
    [21, '消散段：数拍别抢', '第 21–22 小节织体突然抽空：B3+G♯4、E3+G♯3+B3、C2、G♯4、D4 一个音一个音地出现，中间大片留白。这里是全曲最容易抢拍的地方——每个音之间隔一到两拍，跟着音频数满再落下一个音。'],
    [24, '安静重述与属七准备', '第 23–24 小节 A♯m7 的分解（A♯3+C♯4+G♯4 与 A♯4+C♯5），E♭5、F5 高音轻点；第 25 小节 D♭4、C♯2 单音，末拍 G2+G3+B3+D4+F4 —— 这是 G7 和弦，B3 是还原记号，别弹成 B♭。'],
    [26, '终止花火', '第 26 小节琶音重新涌起，A6/D♯6 的极高音闪两下；第 27 小节 F3–G♯3–A♯3–C♯4–D♭4–F4 一整串冲上去，A♯5、D♯6 收在顶上。最后的花火要一气呵成，冲高时渐强。'],
    [28, '终止和弦', '第 28 小节 B♭3+C♯4 先收，E♭2+B♭2+E♭3 三个八度低音落下，最后 E♭4+G4 拉长到曲末。让踏板把余音放完再松手，不要再补音。'],
]

# [bar, sec, midi, decision, reason].  Full-band regime (§5, 760/1014=75%
# unsupported -- Transkun can't hear most of this dense arpeggio BGM);
# harmonic-isolation rule: only notes outside local chord ±1 semitone and
# outside the E-flat diatonic set go into review.
REVIEW = [
    [2, 6.526, 57, 'keep', '调外音 A：D♯m7 上下文中的孤立音，与音频核对'],
    [16, 57.084, 66, 'keep', '调外音 F♯：E♭ 上下文的降六度色彩（局部估计为 F♯add9），与音频核对'],
    [18, 66.304, 66, 'keep', '调外音 F♯：G♯add9 上下文中的孤立音，与音频核对'],
    [26, 93.294, 57, 'keep', '调外音 A：D♯ 上下文中的孤立音，与音频核对'],
    [26, 93.764, 57, 'keep', '调外音 A：D♯ 上下文中的孤立音，与音频核对'],
]

CFG = dict(
    id='seria-gate-new', folder='.local-work/seria-gate-new', job='.local-work/jobs/02275b51357404129b16',
    title="赛丽亚的旅馆 · ACT.5-大转移前", label='赛丽亚旅馆',
    performer='DNF OST Gate New 原曲 · 录音听写初稿', attribution='Neople 地下城与勇士 · 录音分手推定',
    url='https://www.bilibili.com/video/BV1ve411174W/',
    ticks=16, phase=0.855, end=103.421, fifths=-3, tonic=3, start_bpm=80,
    chords_per_bar=2, lessons=LESSONS, review=REVIEW,
)

if __name__ == '__main__':
    audiotake.cli(CFG, __doc__)
