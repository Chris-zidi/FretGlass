# 其他 AI 交接的钢琴谱 · 逐曲复核

## 没有聊天记录就复制这一段

```text
先打开 HANDOFF.md 首屏、skills/fretglass/references/simple-piano.md，再读本页。不要重跑转谱模型。确认同录音缓存，先通过 node simplecheck.cjs，然后照下方命令复现本轮疑点。一次只处理一首的一句，先听上下文和重复段，写出低音线、可哼主句、两个连续动作与松手点。逐个说明内声为什么不可少。不能用调性或多数投票给同一组所有键背书。用网页实际落键核分手，不能拿谱面时长替代手部接触。保留原始证据，优先调整独立练习版。记录本次听了哪里、哪些未核、保留或简化的理由，把失误做成能失败的反例，重建分手媒体再验收。未复听的项目只进队列，不宣布是错音。
```

## 重现

项目目录运行。全批次和单曲任选一条。批次清单固定为本次交接的 19 份练习谱、First Love 与 Lilac 三层。新接手曲目用实际 ID 指定，不能把新谱混入旧基线。仅有 Git 仓库时可运行 `node simplecheck.cjs` 与 `node quality.cjs 曲目ID`。其余检查依赖本地录音、缓存或运行中的网页。

```powershell
node handoff.cjs
node simplecheck.cjs
python -B -X utf8 skills/fretglass/scripts/run.py inherit --clips
node inheritlive.cjs
```

```powershell
python -B -X utf8 skills/fretglass/scripts/run.py inherit kiroro-mirai-he --clips
python -B -X utf8 skills/fretglass/scripts/run.py evidence kiroro-mirai-he 39 --clips
node quality.cjs kiroro-mirai-he --json
```

- 查看本机 `.local-work/practice-audit/`。全批次 summary.json，单曲 selected.json，另有每曲 CSV、一个保调慢听 WAV 和全批网页接触结果 contacts.json。先查 error、issues、focus。focus 是优先听的位置。脚本按密度、八度与弱低声部等风险排序，目标靠前不等于原曲错误。缺缓存或版本不符时定位 .local-work/jobs 下匹配的源，不能换同名曲凑结果。
- 每个练习音检查本版原音起点前后的频带。最多 200 ms，网格较密就收窄，过短或靠近文件边缘时保留空值。A、B 是 ByteDance、Transkun 在网格起点附近 70 ms 内是否报同一音。换拍、装饰音、并格需对照原始起音。左右手用数字 0/1 表示左右建议，空白为独立乐器。low-octave 是同组低八度的谱峰弱 16 dB 以上且缺双模型共报或没有模型，weak-bass 是同组三键以上时左手某音比最强弱 18 dB 以上，前后增长不足 4 dB。仅作听辨排序。混音电平不是力度，阈值不通用，不能用于直接删音。
- dense、octave 为单手四键以上。tutti 为一次至少六键。jump 是短时间移腕候选。empty 必须从 issues 看，空小节没有音符行。First Love 的 span 指亮键数据的原始持续区间，实际要看 First Love 网页 contacts。Lilac 的 arrangement 是编配建议，不和 strings、guitar 候选合成一个双手谱。
- `node inheritlive.cjs` 在页面逐组跳到起音后约 5 ms，核对触键、重复用指、交叉和跨度。四首修订后，19 份练习谱共 27,588 个音、11,411 组，加 First Love 577 组合计 11,988 组。旧 11,989 组包括 Departures 54.035 秒的余音。该命令不检查没有新起音的空隙，另用 `node simplecheck.cjs` 和 `node livecheck.cjs departures yukinohana kiroro-mirai-he huohua` 核对固定候选、新按和持键。首次加载、试听、分手、倍速、C 调和切换用 `node handoff.cjs --test`。实录与练习琴对照见[力度实播](playable-piano.md)。诊断与音频只留本机。

## 逐曲听辨记录 · 2027-01-02

按交接队列和新增谱的历史划分，不靠 Git 作者名猜模型。以下为四首修订前的历史记录，19 份共 27,600 个练习音，11,412 组。18 份有双模型缓存，赛丽亚是手工乐队简编。每份听一段 0.65 倍速高风险位置，再听八个空小节。建议的弹法只用于下一轮对照。除明确标为已改的点，不据此改原谱。位置是当时的教学小节和秒数。

| 曲目 ID | 小节 · 秒 | 下次接手先试什么 |
| --- | --- | --- |
| blue-hour | 10 · 44.396 | G3、B3 没有明显重新抬头。先听上一低音是否仍响，再试右手 G4、B4、D5。已改的 3、9 小节是对照组。 |
| debussy-clair-de-lune | 14 · 63.101 | 低 B♭2 很弱，F3 与 B♭3 较清楚。先对照独奏谱再决定保留低八度，9/8 的脉冲不能按四分拍解释。 |
| departures | 15 · 52.642 | D1 比 D2 弱约 29 dB，D2 与 D3 同有支撑。先弹 D2，右手取 G3、D4，试听挂留色彩是否丢失。保留力度曲线。 |
| eyes-nose-lips | 49 · 160.745 | G3 弱而 C4 很强。试把持续的 C4 与新弹的 E4、G4 分开，E5 是旋律还是倍频要回看前后。 |
| hanamizuki-ac | 21 · 70.607 | 鼓和伴奏同落。A2 起音明显，先从 A2 和 D4、E4、G4 的色彩试起，别要求右手齐按五键。 |
| hanamizuki | 57 · 206.737 | 另一版演奏。B2 较弱，上方 B3 有新起音，先分辨下方是否只是余音，不能套用伴奏版的时轴。 |
| huohua | 156 · 302.917 | 双模型都报的 E3 仍弱，不能整组放行。先试 E2、G♯2 与上方 E4，核内声和踏板尾音。 |
| jinfeng-yulu | 11 · 30.977 | A3 弱而 A4 明显。试让左手休息，保留 E4 与 A4，听 B4 是否需要重新起音。 |
| kiroro-mirai-he | 39 · 122.977 | 伴奏九键分层最突出。左 F3、A♭3、B♭3、D♭4 与右 F4、A♭4、B♭4、D♭5、F5。先找低音和鼓的重拍，试听只留一层 B♭ 小和弦色彩，再按需要补七音。禁复制上下八度。 |
| kokorozuki | 34 · 97.620 | 可以听到歌声。F2 强，A♭2 和 E♭3 弱。左手先落 F2，右手只选一层，先区分伴奏与跟唱旋律。 |
| littleroot | 14 · 30.735 | G3 和 F5 清晰，G2 很弱。先验 G3 与 F5 的双线，核 G2 是否有自己的起音。 |
| maidens-longing | 18 · 38.731 | A3 较 A4 弱约 23 dB。空灵质感先听 A4 对 C♯6，低 A 不作为默认必弹。 |
| manman-xihuan-ni | 45 · 165.169 | 有清晰人声，八个候选全在 A4 及以上。优先分出真实伴奏，不能把歌声泛音同时交给双手。 |
| seria-gate-new | 2 · 5.598 | E♭3 与 E♭4 有强度差，乐队简编的低音有教学意义，未确认原乐器指法。21–22 主句已补，别误判为停奏。 |
| sloboogie | 7 · 19.166 | 人声、鼓、伴奏同时出现，先查 B3 是否重击，别把每个高音都当作钢琴旋律。版本未换。 |
| sweet-memories | 60 · 209.106 | 歌声在上，左手四音。试听只留低音与三度/七度，分清哪条线应该唱。 |
| wo-ba-wo-zui-zui | 39 · 137.623 | A2 比 A3 弱约 24 dB，E4 起音更清楚。先核前一拍是否仍持续，避免反复补低八度。 |
| yukinohana | 75 · 258.807 | **反例**。两个模型都报 E♭1，仍比 E♭2 弱约 36 dB。先听 E♭2 与上方三和弦，回看原谱再决定最下层。 |
| yuna-truth | 53 · 156.256 | 人声和弦乐突出。六键都只有主模型报，E4 很弱。先分离伴奏再写双手，原截段尾部仍有人声。 |

### 早期协作

- First Love 视频转谱。第 43 小节 117.196 秒，F♯1 比 F♯2 弱，仍需回看视频键位，不能按混音强度覆盖画面证据。第 39 小节 104.533 秒与第 72 小节 192.511 秒已另听并修正。保留 first.json 1222 条，first_practice.cjs 左手接 C♯4，后一句舍 C♯1，左手 C♯2、C♯3，右手 B3、D♯4、F♯4。先前原始持续时间扫出 28 个跨度，网页只有 2 处，处理后原始区间仍有 26 处，但 577 组实际起音都可分配。复现用音频环境运行 `classical_stems.py first`，再 `node build.cjs`、`node firstcheck.cjs`。不能删除第 72 小节 193.510 秒 B3 的右手分配。
- Lilac 三层都走混音窗口检查，未当成三份钢琴转写。弦乐 35.140 秒听长音延续，吉他 23.364 秒的低 F 可能是钢琴尾音。3 个低置信候选不能说成录音里确有吉他。15.505 秒 A2 所在的 303 音弹唱方案另列，避免把编配当原版。用 `node bandcheck.cjs`。
- 八个无新起音小节。火花 121、环佩 32、雪の華 6 为余响或持续音。心做し 69 人声、70 接近静音。Truth 63、75、83 含人声或乐队，保留和声提示，钢琴待核。不得统一补根音，也不能把全曲空小节都叫休止。

## 交接时怎样判定能不能发布

拿一个真低音和一个疑似重击作对照。听完再写 keep / omit / open，至少记录起点、上一音什么时候松、证据、与原候选的差异、学生第一遍怎么弹。如有新失败类型，先构造会失败的测试，再修主流程，写明修后实际通过哪一项。上一助手的数字是排查入口，不能当作必须复刻的成绩。

## 前任复听结果 · 2027-01-02 03:40

只改练习层（`practice` 钉法），原候选 `takes/*.json` 的 notes 不动。测法：`run.py evidence <id> <bar> --clips` + 原声窄带谱峰（`.local-work/probe_band.py`）。

| 曲目 ID | 小节 · 秒 | 实测与决定 |
| --- | --- | --- |
| departures | 15 · 52.642 | D1 −72.8 dB（仅主模型，36.7Hz 无起音，背景级）→ 左手只落 D2，右手 D3/G3/A3/D4 保留（keep 候选）。54.035 的 D2 是 73.4Hz 持续衰减的余音 → 整组 omit（空列表 + `omit` 标记）。 |
| yukinohana | 75 · 258.807 | D♯1 双模型但 −65.8 dB（D♯2 −29.2）；38.9Hz 无起音、77.8Hz 从 −35 跃到 −5 dB → 左手只落 D♯2，右手 D♯4/G4/A♯4/D♯5 保留，省略 D♯1。 |
| kiroro-mirai-he | 39 · 122.977 | 九键分层（下层 4 + 上层 5）。A♯4 −27.1 双模型最清楚、F4 −38.8 双模型；下层全弱（仅主模型）。按上表建议只留上层一层 B♭m 三音：右手 F4 A♯4 C♯5，左手让出；省下层八度复制、F5 重复与弱七音 G♯4。 |
| huohua | 156 · 302.917 | 七键齐落，E3 双模型却 −61.0 dB。按上表建议留 E2+G♯2 与上方 E4 三键骨架：左手 [40,44]、右手 [64]，省内声 B2/E3/G♯3/B3。 |

机制说明：`practice` 的 `left=[] right=[]` 现在表示「这组没有新起音」——`audiotake` 会写 `omit:True`，`piano_layout.pinned()` 据此整组不排（只减练习层），`simplecheck.cjs` 有对应通过用例与 6 个非法编辑拒绝用例。改完记得 `classical_stems.py <id>` 刷新单手音轨，再 `node build.cjs`、`livecheck`、`handoff --test`。
