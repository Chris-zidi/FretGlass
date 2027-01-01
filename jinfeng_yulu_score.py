"""Audio-led piano draft for 金风玉露 (Jin Feng Yu Lu), Moonlight Blade BGM.

Input is the local dual-model transcription of the Bilibili recording
(BV15V4y1X7s2, 103.398 s, real piano cover by 钢铁女侠V):
ByteDance piano transcription plus Transkun, with hand separation from the
cost split of arrange.py.  The original Chen Zhi-yi track (2015 七夕主题,
2016 ReMastered adds piano+harp dialogue over strings); this piano cover is
the transcription source.  Timeline is independent of other takes.
"""
import audiotake

LESSONS = [
    [1, '引子的五音上行', '第 1 小节右手 D5–E5–G5–E5–G5–B5 在两拍半里来回流动，末拍左手 C3 与右手 A5 同落，紧接 G3。引子是全曲的种子：上行到 B5 就回头，别冲太快。'],
    [3, '主题 A 的钟摆动机', '第 3 小节右手 A5–B5–D6–B5–A5+B5–G5，末拍左手 G2+A5、D3+B5 低音铺底。第 4 小节左手 G3–A3–G3+B3–D4–F♯3+A4 上爬、右手 B5–B4–A4 呼应。旋律音之间的间隔均匀，像钟摆，跟着音频找 rubato 的呼吸点。'],
    [7, 'B7 的导音 D♯', '第 7 小节左手 A3、D♯4+A5 同起——D♯ 是 B7 的三音（和声小调导音），这里别弹成 D；右手 B5–D6–B5–A5 顶着走，末拍 G2 低音落定。这是主题 A 里唯一的紧张点，过小节就松开。'],
    [9, '空拍的过渡句', '第 9 小节右手 G4–D4–E4–G4–E4–G4–B4 一拍一音慢慢走，左手不接。这小节是 A 段到 B 段的桥，音少但要稳，速度别赶。'],
    [10, '琶音织体的进入', '第 10 小节起左手 C3+G3+E4 四音琶音组一小节四次，右手 A4 一根线浮在上面。左手每组间隔约 0.7s，像心跳，是全曲织体的基础型——先只练左手四次循环，再叠右手。'],
    [11, 'F♯m7♭5 的借用色彩', '第 11 小节左手 C3+F♯3+A3+E4（F♯m7♭5 全套），右手 D5–B4–A4–G4 逐级下行。这个半减和弦是 G 大调借自小调的色彩音，整组一起按，别拆开练。'],
    [18, '十六分华彩的双手咬合', '第 18 小节双手十六分快速交替：左手 A2/E3/C4/D3 打底，右手 A5–E5–C5–A5–E5 上下穿行。左手每 0.3s 换一个位置，右手每 0.15s 一音——先分手开节拍器练到不打架，再合。'],
    [20, 'Em 的持续摇摆', '第 20 小节左手 B2–E3–F♯3–G3–B3–E4 一步一步上，右手 B5–B4–E5–B4–E5–B4 交替应答，两手始终隔开。这是全曲最简单的摇摆段，放松弹。'],
    [21, '推向高潮的上行', '第 21 小节右手 A5–B5–D6–E6 四音级进（Bm7→Esus4），左手 B3+F♯4、B4 撑住。第 22 小节 A7 进来（C♯3 是 A7 三音，别弹 C），第 23 小节左手 D3+A3+C4+F♯4 属七铺开，右手 A5–B5–D6 继续推。这三小节是全曲的爬坡，一节比一节高。'],
    [25, '八度级进的长爬升', '第 25 小节左手 A3–B3–D4–G4–A4、右手 G4–A4+B4–B4+G5–D5+B5–G5+D6 双手同时级进上行到 D6+G5。每个位置只停 0.3s，连贯、渐强，是高潮前的最后冲刺。'],
    [26, '高音顶点的华彩', '第 26–28 小节进入 E6–G6–A6–B6 直到 D7 的高音区（m93–98），双手交替敲出闪烁的高音，bar 28 密度最大（A6/B6 交替后 G6 收）。音区高、力度轻，像流星划过——按谱面手指位置弹，别找错八度。'],
    [29, '高潮后的大留白', '第 29 小节只有一个 B6 与 1.5s 后的 E3，然后整小节空白。这是刻意的呼吸（原曲「大量留白」的设计），双手都停，数满拍子再进 30 小节，别补音。'],
    [31, '属功能准备与再现', '第 31 小节 Esus4→E（左手 A3、E4，右手 A5–B5–G5–E5 下行），第 32 小节 D3–A3–C4+F♯4+A5 进 D7——C4 是 D7 七音，轻。第 33 小节回到 Gadd9：B5–A5–G5 主题音重新出现，尾声开始。'],
    [34, '尾声的级进收束', '第 34 小节双手交替级进上行 B3–D4–G4–A4–B4–D5（一只手接一只手），第 35 小节只剩 G5 一个音收尾。最后这个 G5 让踏板放满，别补任何音——与原曲「千言万语尽在旋律之中」的收法一致。'],
]

# [bar, sec, midi, decision, reason].  Per-note rule (§5, 30/465=6.5%
# unsupported, piano solo source with clean support).
REVIEW = [
    [8, 22.596, 55, 'keep', '弱音（vel 37）且无第二模型支持：Gadd9 上下文；右声道模型同报'],
    [11, 30.977, 57, 'keep', '弱音（vel 40）且无第二模型支持：F♯m7♭5 上下文；右声道模型同报'],
    [13, 36.726, 62, 'keep', '弱音（vel 36）且无第二模型支持：Em7 上下文；左声道模型同报；右声道模型同报'],
    [13, 37.075, 64, 'keep', '弱音（vel 48）且无第二模型支持：Em7 上下文'],
    [14, 38.508, 45, 'keep', '弱音（vel 40）且无第二模型支持：Am7 上下文；左声道模型同报'],
    [15, 42.305, 60, 'keep', '弱音（vel 39）且无第二模型支持：Asus4 上下文；左声道模型同报'],
    [15, 42.444, 60, 'keep', '弱音（vel 36）且无第二模型支持：Asus4 上下文；左声道模型同报'],
    [15, 42.764, 52, 'keep', '弱音（vel 43）且无第二模型支持：Asus4 上下文；右声道模型同报'],
    [18, 50.63, 59, 'keep', '仅主模型检出：Cmaj7 的和弦音，小标记为可疑；左声道模型同报；右声道模型同报'],
    [18, 50.63, 67, 'keep', '仅主模型检出：Cmaj7 的和弦音，小标记为可疑；左声道模型同报；右声道模型同报'],
    [18, 50.63, 72, 'keep', '仅主模型检出：Cmaj7 的和弦音，小标记为可疑；左声道模型同报；右声道模型同报'],
    [19, 52.081, 60, 'keep', '仅主模型检出：D7 的和弦音，小标记为可疑；左声道模型同报；右声道模型同报'],
    [19, 52.081, 72, 'keep', '仅主模型检出：D7 的和弦音，小标记为可疑；左声道模型同报；右声道模型同报'],
    [19, 52.081, 81, 'keep', '仅主模型检出：D7 的和弦音，小标记为可疑；左声道模型同报；右声道模型同报'],
]

CFG = dict(
    id='jinfeng-yulu', folder='.local-work/jinfeng-yulu', job='.local-work/jobs/958d87f55f7867f0584e',
    title='Jin Feng Yu Lu · 金风玉露', label='金风玉露',
    performer='钢铁女侠V 真钢琴演奏 · 录音听写初稿', attribution='陈致逸《天涯明月刀》七夕主题 · 录音分手推定',
    url='https://www.bilibili.com/video/BV15V4y1X7s2/',
    ticks=16, phase=0.799, end=103.398, fifths=1, tonic=7, start_bpm=90,
    chords_per_bar=2, lessons=LESSONS, review=REVIEW,
)

if __name__ == '__main__':
    audiotake.cli(CFG, __doc__)
