"""Audio-led piano draft for Hanamizuki karaoke accompaniment (花水木 弹唱伴奏).

Source: Bilibili BV1UF411F7Am p02 (纯伴奏版, Yamaha DGX-670 piano
accompaniment, no lead vocal), 106.741 s.  Key is D major (the singable
karaoke key; the Hirohashi solo take `hanamizuki` is in E major).  Sixteenth
grid: 16 pulses per 4/4 bar, quarter ~70.8 BPM, phase 0.851.  The chart holds
only the accompaniment the user sings over -- melody line is intentionally
absent from the audio.
"""
import audiotake

LESSONS = [
    [1, '前奏的低音与高音线', '左手 D3+L 分解，右手 A4–E5–F#5 浮在上面；第 4 拍 A5、D5 两个短双音收句。先把左手四个低音弹稳，右手只跟着唱。'],
    [5, '柱式三音的伴奏型', '右手 F#4+A4+D5 三音每拍齐落，共四次；末拍左手 A3 补低音。这是整首弹唱的基本型，先把它练到不用想。'],
    [9, 'Em7 的层进与换低音', '前两拍左手 E2+E3、右手 D4+E4+G4+B4；第 3 拍低音换 A2，音组不动；末拍右手 C#5–F#4–D5–G4–E5 一小串。注意第 3 拍只换左手。'],
    [13, 'Gmaj7 的低音线与上行', '左手 D2→A2→F#3 三个低音，右手 G4+B4 长音；后半拍右手 F#4–A4–D5 双音起、E5–F#5–G5 十六分上行。上行要匀，别越弹越快。'],
    [17, '半音上行的低音连接', '左手 A2→B2→C#3→D3 逐拍上行（Aadd9 到 Em7 到 D），右手织体同步变厚。低音这条线是弹唱版的灵魂，单独练到流畅。'],
    [25, '副歌最密的一小节', 'Em7 起步后左手 E3+G3+B3+D4+E4 全开，第 3 拍换 A2+G3+A3；末拍右手 G3–A3–C#4–E4 半拍群。先慢速分手，数清再合。'],
    [26, '回到主歌型', '与前奏同型：左手 D2/D3，右手 A4+F#5 长音；第 3 拍后 A5、D5 双音。副歌后回到这里会突然变轻，是设计好的呼吸。'],
    [30, '结尾的上行', '右手 E5–F#5–A5–D6–E6 一路上去，最后 F#6 长音收；中间 101.2s 处 A5+D6+E6 三音叠一下。高音区手别紧张，音色要亮而不要砸。'],
]

REVIEW = [
    [10, 32.545, 50, 'keep', '弱音（vel 48）且无第二模型支持：D 上下文'],
    [15, 51.511, 78, 'keep', '仅主模型检出：Dmaj7 的和弦音，小标记为可疑；左声道模型同报；右声道模型同报'],
    [15, 51.511, 81, 'keep', '仅主模型检出：Dmaj7 的和弦音，小标记为可疑；左声道模型同报；右声道模型同报'],
    [18, 60.219, 69, 'keep', '弱音（vel 48）且无第二模型支持：D 上下文；左声道模型同报'],
    [18, 61.305, 58, 'keep', '调外音 A#：F#7 上下文中的借用音；左声道模型同报；右声道模型同报'],
    [19, 62.17, 69, 'keep', '弱音（vel 49）且无第二模型支持：Bm7 上下文；右声道模型同报'],
    [19, 64.223, 55, 'keep', '仅主模型检出：Am7 的和弦音，小标记为可疑'],
    [21, 70.046, 59, 'keep', '仅主模型检出：Em 的和弦音，小标记为可疑'],
    [21, 71.235, 55, 'keep', '仅主模型检出：A7 的和弦音，小标记为可疑'],
    [21, 71.816, 61, 'keep', '仅主模型检出：A7 的和弦音，小标记为可疑；左声道模型同报'],
    [21, 71.816, 69, 'keep', '仅主模型检出：A7 的和弦音，小标记为可疑'],
    [21, 72.081, 57, 'keep', '仅主模型检出：A7 的和弦音，小标记为可疑'],
    [22, 74.416, 59, 'keep', '仅主模型检出：F#7 的和弦音，小标记为可疑'],
    [22, 74.831, 46, 'keep', '调外音 A#：F#7 上下文中的借用音；左声道模型同报；右声道模型同报'],
    [22, 74.831, 58, 'keep', '调外音 A#：F#7 上下文中的借用音；左声道模型同报；右声道模型同报'],
    [22, 75.569, 66, 'keep', '仅主模型检出：F#7 的和弦音，小标记为可疑'],
    [29, 96.382, 45, 'keep', '弱音（vel 46）且无第二模型支持：D 上下文'],
]

CFG = dict(
    id='hanamizuki-ac', folder='.local-work/hanamizuki-ac', job='.local-work/jobs/bbf496757739a358bc79',
    title='ハナミズキ · 花水木（弹唱伴奏）', label='花水木伴奏',
    performer='DGX-670 钢琴伴奏（弹唱用）· 录音听写初稿', attribution='一青窈 · 益子多四郎 · 录音分手推定',
    url='https://www.bilibili.com/video/BV1UF411F7Am?p=2',
    ticks=16, phase=0.851, end=106.741, fifths=2, tonic=2, start_bpm=70,
    chords_per_bar=2, lessons=LESSONS, review=REVIEW,
)

if __name__ == '__main__':
    audiotake.cli(CFG, __doc__)
