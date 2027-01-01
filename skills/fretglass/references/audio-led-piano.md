# 录音直出钢琴谱 · audio-led take（无谱）

只拿到一段钢琴独奏录音（B 站搬运/用户视频），没有可用的双谱表谱面时，走这条路：双模型听写 → 解出拍点网格 → 量化成双手谱与和弦 → 接进透明琴房播放器。
产出是 `takes/<曲目ID>.json` + `.local-work/<ID>/`（录音、C 调副本、`beats.npy`）+ `.local-work/hands/<ID>/` 16 条练习音轨，页面入口 `http://127.0.0.1:48631/?song=<ID>`。

它与 `references/from-zero.md` 的 `dual` → `preflight` 路线不同：那条输出 `practice.json` 供另一套练习页使用；这条直接写本项目的 `takes/` 谱，**每首独立时间轴**，不复用任何旧曲的相位、格数、小节数或调。

已跑通的两首（后续模型照抄 `hanamizuki_score.py`，不要改 `takes/` 里的 JSON）：

| | 火花 huohua | 花水木 hanamizuki |
|---|---|---|
| 素材 | BV11Y4y1E7th · Lazypianist 钢琴改编 | BV1KT411c7g3 · 広橋真紀子 钢琴独奏 |
| 录音时长 | 372.906 s | 331.325 s |
| 双模型缓存 | `.local-work/jobs/5ff872c11459c0e2c6f4` | `.local-work/jobs/d179ffc5ef12b3e839ce` |
| 速度 | 约 123 BPM | 约 65.4 BPM，有 rubato |
| 网格 | `ticks=12`（三连音八分），`phase=0.777` | `ticks=16`（十六分），`phase=0.827` |
| 每拍格数 K | 3 | 4 |
| 调 | B 大调 `fifths=5 tonic=11` | E 大调 `fifths=4 tonic=4` |
| 成品 | 187 小节 / 2928 音 / 1646 组起音 / 踏板 242 / 待核 10 | 87 小节 / 1567 音 / 878 组起音 / 踏板 221 / 待核 59 |
| 构建脚本 | `huohua_score.py`（首例，手写版） | `hanamizuki_score.py` + `audiotake.py`（模板） |

---

先执行[钢琴练习编配与验收](playable-piano.md)。下文模型分歧与和弦相容仅供疑点排序，不能用通过率决定真伪。

## 0 · 开工前

1. 读 `HANDOFF.md` 第一屏，`node handoff.cjs` 看服务与本地素材；确认 `node server.cjs` 在 127.0.0.1:48631 在线。
2. 选源：优先"真钢琴独奏、时长 4–7 分钟、有清晰低音"的搬运/演奏视频。同一首歌多个版本时先写进对话让用户确认，或选流传最广的钢琴改编（例：花水木先列出 BV1KT411c7g3 広橋真紀子、BV1dp411f7cP CANACANA、BV1k44y1874b Synthesia 精扒谱，再定第一个）。Synthesia/亮键视频可当对照，不当作主源。
3. 定 ID：小写字母开头，只含小写字母、数字、短横线，≤49 位（`take_catalog.cjs` 会校验）。目录约定：
   - 工作目录 `.local-work/<ID>/`，录音放 `.local-work/<ID>/recording/<ID>.m4a`
   - `performance.m4a` 是 `recording/<ID>.m4a` 的逐字节副本（页面播放用），`piano.wav` 是 44.1 kHz 立体声 PCM
   - 练习音轨 `.local-work/hands/<ID>/`（`classical_stems.render` 生成）
4. 下载（B 站）：
   ```powershell
   yt-dlp -f "bestaudio[ext=m4a]/bestaudio" --no-playlist -o ".local-work/<ID>/recording/<ID>.%(ext)s" "https://www.bilibili.com/video/BV…/"
   ffmpeg -nostdin -y -v error -i ".local-work/<ID>/recording/<ID>.m4a" -vn -ar 44100 -ac 2 -c:a pcm_s16le ".local-work/<ID>/piano.wav"
   cp ".local-work/<ID>/recording/<ID>.m4a" ".local-work/<ID>/performance.m4a"
   ffprobe -v error -show_entries format=duration -of default=nw=1 ".local-work/<ID>/recording/<ID>.m4a"   # 记下时长，写进 end
   ```
5. 找源：`yt-dlp "bilisearch…"` 会 412。用 curl 带 UA/Referer 调 `https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=…`（输出存到工作区文件再用 python 解析，`-o` 写 `/tmp` 在 Git Bash + Windows Python 下会找不到文件）。搜日语原名 + ピアノ/钢琴/伴奏。版权音频、视频、模型、`.local-work/` 永不入库。

### 0b · 演奏版 vs 伴奏版（先问用户要哪种效果）

**两种版本解决的问题不同，动手前必须分清**（2027-01-01 花水木返工的教训：给用户演奏版，用户要的是"弹唱拿来用的伴奏"）：

- **演奏版（piano solo / 钢琴独奏、演奏、扒谱、cover）**：改编者把整首歌（含旋律）弹成钢琴独奏。音频=钢琴，谱=完整编曲（旋律+伴奏都在琴上）。适合学琴、听写练习。**不适合弹唱**——旋律已经被琴占了。
- **伴奏版（伴奏 / ピアノ伴奏 / カラオケ / inst / off vocal / 无和声 / 纯伴奏）**：给唱歌用的背景轨，**旋律（主唱）不在音频里**。用户自己唱旋律，琴/乐队只铺伴奏。适合弹唱。

**搜索判别法**（同一首歌要各搜一遍）：
1. 关键词组：演奏版搜 `曲名 ピアノ` / `曲名 钢琴`；伴奏版搜 `曲名 ピアノ伴奏` / `曲名 伴奏` / `曲名 カラオケ` / `曲名 inst` / `曲名 off vocal` / `曲名 纯伴奏` / `曲名 无和声`。
2. 从标题判别：`【钢琴演奏】【ピアノソロ】【Piano solo】【扒谱】【钢琴弹唱】`（弹唱=琴+人声都有，两头不讨好，只当参考）→ 演奏版；`【伴奏】【卡拉OK】【ニコカラ】【off vocal】【纯伴奏】【无和声】【伴奏制作】` → 伴奏版。
3. 用 `yt-dlp --skip-download --print "…%(description)…"` 读简介确认：常见"KTV On/Off Vocal"（双版本合一，要切分）、"纯伴奏版"（多 P 视频的第二分 P，如 BV1UF411F7Am p02）、"卡拉OK练习搬运"（官方伴奏带）。
4. **伴奏版的乐器选择影响谱面质量**：首选 `ピアノ伴奏`（纯钢琴无人声）——音频是钢琴，转写谱干净、和音频一一对应；次选 KTV 官方伴奏（全乐队：钢琴+弦乐+鼓），音频最适合唱，但钢琴模型转写会把鼓/弦乐都捡进来，谱面噪声大，须在 HANDOFF 写明"谱面仅作参考，以音频为准"。多 P 视频用 `?p=2` + `--no-playlist` 下指定分 P，时长用 `ffprobe` 实测。
5. 伴奏版常见坑：时长 1–2 分钟的可能是"示范伴奏"（只编了一两遍主副歌，弹唱可循环用，但要告诉用户）；KTV 伴奏开头常有前奏提示旋律（人声哼唱或导唱），转写时会混进旋律线，属正常，写进 review。
6. **全乐队+人声的原曲是最后手段**：伴奏版实在找不到时直接扒原曲录音（如慢布吉 BV1MB4y1578h），谱面会混入人声旋律与电颤琴层，Transkun 支持率可能跌到 20% 以下（见 §5 的和声孤立音规则），必须在 HANDOFF 与回复里写明"谱面含旋律层，弹唱以音频为准"。
7. **YouTube 是 bot 检测重灾区**：2027-01 实测匿名、android/ios/tv_embedded/android_vr 全客户端、`--cookies-from-browser chrome/edge`（浏览器在运行时 cookie 库锁定）都被 "Sign in to confirm you're not a bot" 拦；Playwright 拉起的干净 Chrome（走同一代理出口）也被 Google sorry 页拦——用户本人浏览器能过靠的是登录态+历史 cookie。可行路径：①让用户自己下载后放进 `.local-work/<ID>/recording/`；②用户关掉所有浏览器窗口后用 `--cookies-from-browser` 重试（Chrome 127+ 的 app-bound 加密可能仍失败）；③带 `--remote-debugging-port=9222` 用用户默认配置拉起 Chrome 再 `connectOverCDP`（登录态在，本机实测未验证到拔流那步）。优先用 B 站源，别把时间烧在 YouTube 上。

**变奏家族判读**（2027-01-01 金风玉露案例）：游戏 BGM 常有一段旋律挂多个官方名字的「变奏家族」（金风玉露 = 金风玉露/ReMastered/爱意·金风玉露变奏/风月缠绵/星河良宵/夜雨迟），用户报的名字可能只对应其中一个变体。动手前先搜「曲名 出处 OST」理清家族成员与配器差异（哪版是民乐、哪版加钢琴、哪版是爵士 Bossa），再确认用户要的到底是哪一版/哪一版的钢琴改编；不确定时把家族关系讲给用户听，别默认随便挑一个。K-S 与 MIDI 外部资料照常走，变奏之间调性可能不同。

## 1 · 双模型听写

```powershell
python -B -X utf8 skills/fretglass/scripts/run.py dual ".local-work/<ID>/performance.m4a" --brief
```

- 输出最后一行是 `.local-work/jobs/<hash>/practice.json`，记下这个 job 目录（下文 `job`）。缓存命中会秒回。
- job 内：`practice.json`（arrange.py `--practice` 的双手初稿：`m,t,e,h,vel,bar,beats,touch`，**h 是分手估计，可能有错**）、`.local-work/small.json`（ByteDance 主模型原始音与踏板 `small[1]`）、`.local-work/small.mid`（Transkun）。
- 首次跑约 1 分钟（GPU）。`piano_amt` 缺包时改用 `..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe`，不要改共享环境。
- 本机 2027-01 实测：火花 2928 音，花水木 1567 音，Transkun 支持率 97.5%（花水木 39 音未报）。

## 2 · 节拍与相位（决定网格，最不能猜的一步）

先复制一份 `hanamizuki_score.py` 成 `<ID>_score.py`，把 `id / folder / job / title / label / performer / attribution / url` 与 `end`（录音时长）改成新曲，其余常量先留空跑：

```powershell
.\.local-work\audio\Scripts\python.exe -X utf8 <ID>_score.py --beats      # librosa 节拍，写 beats.npy；打印 tempo / beats / span
.\.local-work\audio\Scripts\python.exe -X utf8 <ID>_score.py --probe      # 每拍 K=2/3/4/6 格的相位与残差
```

`--beats` 用 `start_bpm`（配置项，默认 80）。若 tempo 打出 120–130 而乐曲听起来是慢歌，说明它锁在半拍上（花水木 start_bpm=80 得 65.4；start_bpm≥90 会得 129.2）。两种都能解拍点，见下面的反例。

`--probe` 输出四行，字段含义：

- `k` 每拍格数；`phase` 拍内相位（0..1，圆均值，即每拍第 0 格落在拍点的哪个比例处）；`median` 起音到最近格的偏差中位数（单位：格）；`share25` 偏差小于 1/4 格的起音占比。

判读规则（照做）：

1. `median ≤ 0.06` 且 `share25 ≥ 0.85` 的 k 才是候选。花水木实测：k=2 → 0.061/0.604，k=3 → 0.204/0.608，**k=4 → 0.049/0.880**，k=6 → 0.126/0.660 ⇒ 选 k=4、`ticks=16`、`phase=0.827`。火花：k=3 → 0.777（`ticks=12`）。
2. 候选不止一个时，选"每拍格数"与速度相符的：慢歌抒情（60–80 BPM）多为十六分 k=4；中速流行分解（100–130 BPM）常为三连音 k=3；`k=2` 单独几乎不会胜出（十六分音落在两个八分中间，会拉低 share25）。
3. 把选定的 `phase` 三位小数写进配置；`ticks = 4 * k`。**非 4/4 拍（如 9/8 月光）：CFG 加 `beats_per_bar=9, meter='9/8'`，`ticks = beats_per_bar * k`**（audiotake 已参数化；拍单位取八分音符时 k=2 → ticks=18）。
4. **probe 全不达标 / 多 k 接近时的实锤法**（2027-01-01 环佩凭栏案例）：k=2/3/4/6 的 share25 都在 0.76–0.86 挤在一起、谁都不过线时，不要硬选数字最好的，改用两条证据定位真拍层——
   a. **拍内起音位置直方图**：把起音映射到最近拍点内的分数位置，按 8/12 等分计数。若起音聚在 pos 0 和 pos 4（8 等分），说明这条节拍轨其实是**半拍层**，真拍点在它的两倍速（环佩凭栏：56.79 拍轨 pos 0/4 聚集 → 真拍点 114.84）；若聚在 pos 11（12 等分）是整体相位偏移（演奏略抢拍），不是网格错。
   b. **IOI 分位数对照**：起音间隔的 25/50 分位数对应哪种音符时值。环佩凭栏 median IOI 0.499s = 114.8 BPM 的四分音符（旋律步进），10–25 分位 0.081–0.142s = 十六分（fill 跑动）→ 网格必须能分辨 0.13s → 选 k=4 ticks=16；若选慢一层的 ticks=8 会把十六分并掉。
   c. 外部资料交叉验证：MuseScore 页面常写「N measures / duration」，`duration/N*4` 反推 quarter BPM；poppiano 标 60 BPM 可能是打印速度单位不同，别只信一家。
5. `k=6`（或更细）share25 反超 k=4 时通常是**细网格假象**：格子越细 fit 越好，但 median 更差、且 pulseLights 只支持 8/12/16 格。除非曲子真有六连音音型（用直方图验证），否则弃用。
6. 网格漂移自检（必须人工看，不要只看上面的数字）：再按第 3 节的方法确认段落边界落在 4 的整数倍小节上。**反例（花水木）**：start_bpm=100 得到 129.2 BPM 的半拍节拍轨，k=2 时 median 0.035、share25 0.93、合并组 16，数字比方案 A 还好，但全曲只有 85 小节，且副歌起点落在第 17/31/64 小节（不是 17/33/65），说明中段稀疏处长音处**少算了 1.5–3.5 小节**，弃用。判据：同一首用两种节拍解出的格编号差 Δ 若在中段跳变（花水木 215–228 s 处 Δ 从 8 跳到 20），就是有一条轨道丢拍了；保留段落边界自洽（小节号差为 4/8/16）的那条。
7. **段落起点非 4 的倍数有两种情形，要区分**：①网格错（如花水木反例，伴随小节号差跳变）→ 换节拍轨；②曲目本身的乐句结构就是如此（环佩凭栏：段落起点 1/6/17/26/29，全部 +1 或非整块，但把各段换算成秒与**原曲录音**的段落时间逐一吻合 → 网格对，乐句本来就不在 4 的倍数上）。判别办法是拿原曲（或最权威的演奏录音）的听感段落时间对照，不要拿"必须是 4 的倍数"硬套。

## 3 · 结构核对（写练习段落前）

在项目根目录用 python 打印：每小节起音所在的格位、最低音、最高音、能量、半小节和弦（成品 JSON 出来后用 `takes/<ID>.json` 再看一遍）：

- **调**：对成品音按 `m%12` 做时长×力度加权，与 Krumhansl 大/小调模板相关，取最高者写 `tonic`（C=0）与 `fifths`（E=4，B=5，C=0，G=1，D=2，A=3，F=-1，B♭=-2，E♭=-3，A♭=-4）。花水木 r=0.985 → E 大调。**K-S 峰不可直接照抄，写调前必须复核两件事**（2027-01-01 两次实测教训）：①直方图与候选调的七个音级逐一对照——缺音级或混入大权重调外音级就是假峰；②直接看逐小节和弦估计的根音集合是否构成某个调的调内和弦群。已见两种假峰：五声假象（环佩凭栏：五声集合 {E,G♯,A,B,C♯} 让 K-S 落在 G♯ 大调，真调 E）；**移调假峰**（赛丽亚旅馆 Gate New：直方图七个音级 {0,1,3,5,7,8,10} 恰是 E♭ 大调全音级、其余音级近零、和弦全是 Fm/Cm7/B♭m/D♭maj7/A♭，但 K-S 峰落在模板形状相似的 E 大调——E♭/E 只差一个模板音级的权重分布就能翻转峰位）。复核后照抄：直方图七音级全中 + 和弦根音成群 + 低音收束，三证合一才写 `tonic/fifths`。
- **段落**：能量（RMS）与音数密度的台阶就是段落边界。花水木按材料分：1–4 引子 / 5 弱起 / 6–13 主歌 A / 14–16 过渡 / 17–24 副歌 / 25–32 间奏式变奏 / 33–48 副歌段 / 49–64 稀疏主歌 / 65–76 末次副歌 / 77–87 尾奏，起点全部是 4 的整数倍小节。与网络上的原曲和弦进行（花水木：主歌 E–B–C♯m–E / A–E–F♯m7–B7，副歌 E–G♯7–C♯m–…）对照可快速确认小节线没有整体错拍。
- **小节数**：`bars = ceil(最大格号 / ticks)`。最后一条经常不满小节（花水木第 87 小节只有 4 格，是终止和弦），正常。
- 底噪/尾音：`END` 取整个文件时长。**若 KTV/MV 源后半段是附片/另一段内容**（表现为某小节后和弦突然全部离调、音级直方图换调、密度突变——如 Truth 的 250s 后），先用 ffmpeg `-t` 剪到歌曲本体（剪后 chord 表回到原调即为界），删旧 performance/piano.wav/piano-c 重跑 dual（缓存键变）与 `--beats`，`end` 取剪后时长+0.3 容差（尾音外推可能略超文件长）。若尾部留白很长也无妨（踏板与音符会在 `END` 截断）；若尾奏后还有掌声/解说，先用 ffmpeg 剪出干净的新录音覆盖 `recording/<ID>.m4a`，删掉旧的 `performance.m4a`、`piano.wav`、`piano-c.mp3`，改 `end` 重跑 `--beats` 与 `--media`。双模型缓存按文件路径+大小+修改时间取键，换文件会重算（同一个 job 也可手动改 `job` 指到新缓存）。

## 4 · 写谱面：`<ID>_score.py` + `audiotake.py`

`audiotake.py`（根目录）是通用构建库；`<ID>_score.py` 只放常量和 `audiotake.cli(CFG, __doc__)`。必填项：

| 字段 | 含义 | 例 |
|---|---|---|
| `id, folder, job` | 曲目 ID、工作目录、双模型 job 目录 | `'hanamizuki', '.local-work/hanamizuki', '.local-work/jobs/d179ffc5ef12b3e839ce'` |
| `title, label` | 页面标题、顶栏按钮文字 | `'ハナミズキ · 花水木'`, `'花水木'` |
| `performer, attribution` | 状态栏署名、版权行 | `'広橋真紀子 钢琴独奏 · 录音听写初稿'` |
| `url` | 素材直链（`take_catalog` 要求 http/https） | `https://www.bilibili.com/video/BV…/` |
| `ticks, phase, end` | 每小节格数、相位、录音时长（秒，三位小数） | `16, 0.827, 331.325` |
| `fifths, tonic` | 调号与主音 pc；**|fifths|≤5**——7 个升降号（C♯ 大调/C♭ 大调）会让 staff 调号第 7 个符号 y 坐标算出 NaN、livecheck 报 "notation out of sync"，改写等价调（C♯→D♭ 大调 `fifths=-5 tonic=1`，5 个降号，练习谱标准做法）。2027-01-01 心做し实测 | `4, 4` |
| `chords_per_bar` | 每小节和弦数：2=半小节（推荐）、4=逐拍 | `2` |
| `lessons` | `[[起始小节, 标题, 练法], …]` | 见 `hanamizuki_score.LESSONS` |
| `review` | `[[小节, 起音秒, MIDI, 'keep'/'omit', '理由'], …]` | 见 `hanamizuki_score.REVIEW` |
| `start_bpm` | `--beats` 的 librosa 起点速度 | `80` |

命令（`python` 一律用 `.\.local-work\audio\Scripts\python.exe`，有 librosa/numpy）：

```powershell
.\.local-work\audio\Scripts\python.exe -X utf8 <ID>_score.py            # 生成/更新 takes/<ID>.json
.\.local-work\audio\Scripts\python.exe -X utf8 <ID>_score.py --check    # 只比对，不重写（验收/交接用）
.\.local-work\audio\Scripts\python.exe -X utf8 <ID>_score.py --evidence # 列出 Transkun 未报的音（写 review 用）
.\.local-work\audio\Scripts\python.exe -X utf8 <ID>_score.py --media    # 生成 piano-c.mp3 + 16 条分手音轨（只读录音）
```

`build()` 做了什么（读懂再改常数）：

- 起音 → 格：`tick = round(K * beatpos(t) - phase + 1)`，再整体平移让第一条起音落在格 0；同一格的起音取平均时间作为该格时刻 `T[k]`，空格线性插值，末尾补足到 `bars*ticks`。
- 时值与松键：每只手的音一直按到**同手下一组起音**或**小节线**（最多一小节）；`touch = min(e, t+3.65, max(t+0.08, next_t - gap))`，`gap` 按同手前后两组音程跨度取 0.026 / 0.055 / 0.13（跨度 ≥9 / >12 半音）。`beats` 是该音时值（四分音符计）。
- 和弦：每 `chords_per_bar` 分之一的音符做 12 维音级向量（每音权重 `min(max(e-t,0.05),0.7)+0.12`，低音额外 +0.03/+0.012 提示），与 8 种和弦模板（`'' m maj7 m7 7 m7b5 sus4 add9`）匹配，空段沿用前一格，首格空则用后一格。`chordTimes` 是该格实际起拍秒数。
- 踏板：直接取 `small.json` 的第 2 元素 `[start, start+dur]`，短于 0.12 s 的丢掉，截到 `end`。
- 断言（不过就修配置，别删断言）：`0<t<touch≤e≤end`；同手同音不重叠；`pulse` 严格递增且长度 = ticks；`chordTimes` 递增；`review` 中 `keep` 必须存在于成品、`omit` 必须不存在（要删音就在 `build()` 前按 review 过滤，`audiotake.py` 目前未实现自动删除，先如实 `keep` 并在理由中写明疑点）。

## 5 · 复核：写 `review`（`--evidence` 的输出必须条条有交代）

1. `--evidence` 给的是"主模型报了、Transkun 没有同音 ±70 ms 候选"的音。**数量规模决定策略**（2027-01-01 三连跑的规则升级）：
   - **占比 <5%**（干净独奏，如花水木演奏版 39/1567）：逐音进 `review`，条条写理由——下述第 3–5 步就是为这个场景写的。
   - **占比 5–15%**（音色混合的伴奏音频，如花水木伴奏版 DGX-670 108/581=18.6%）：改用**和弦组级判定**——按 `(bar, t)` 把成品音分组，组内多数音有 Transkun 支持则整组可信；只收"组内全部无支持且组 ≤3 音"的可疑音、"vel<50 的弱音"、孤立调外音。三首实测：未白镇 481 组仅 1 组无支持（游戏曲音色干净），Departures 77/671 组（伴奏混音含弦乐垫）。
   - **占比 >50% 时（全乐队+人声源，如慢布吉原曲 896/1104=81%）**：无支持彻底无信号，逐条 review 完全作废。改用**和声孤立音**规则：只收"不在局部和弦 ±1 半音容许内、也不属于曲风容许集"的音（慢布吉 1104 音收出 19 条）。曲风容许集按曲而定：布鲁斯/boogie 加 b7 三件套（B 调即 A/D/E 自然音 = B7/IV7/V7 的七度），这些是结构性声音，永不进 review。
   - **占比 >15% 时不要逐条塞 review**：Transkun 是纯钢琴模型，对电子琴伴奏/混音弦乐层天然低召回，533 条逐条 review 是形式主义；无支持率写进 `attribution`/HANDOFF，代表音抽查即可。
2. 时间容差按曲风调：rubato 大的曲（相位中位 >0.15）Transkun 对齐天然偏松，可试 tol 0.12–0.20；放宽无效（如 Departures 550→525）说明是音色问题不是对齐问题。
3. 左右声道佐证（可选但推荐）：跑三首通用版 `.local-work/side3x.py`（改文件顶部的 song 列表）。生成 `.local-work/<ID>/channel0.json`、`channel1.json`。注意：左右声道对**分手**没有区分力（火花实测与 h 无关），只用来给音的存在性投票，不得据此改 `h`。
4. **调外音分三类处理**：
   - 孤立调外音（组内多数调内、个别外调）：进 `review`，写功能（导音/助音/借用和弦三音）。
   - 整组和弦调外（借用和弦，如 Departures 主歌的 Gm/Bb/F 群、花水木伴奏版的 Cadd9）：不逐条，在 `lessons` 或交接里说明段落和声。
   - **系统性转调**（如 Departures 49–56 转调枢纽 A#m7b5/G#m7b5、57–71 整段 A 大调出现 G#/D#）：绝不逐条，lessons 里写明"第 X–Y 小节转 A 大调，G#/D# 是调内音，别当成错音"。
   - **次级属和弦的和弦音**（2027-01-01 雪の華实测）：调外还原音先查局部和弦估计——A♯7（V7/iii）的 C##/E#、D♯7 的 F## 在 MIDI 里就是 C/F/D 自然音，双模型同报即合法和弦音，不进 review 的"调外"分类（雪の華 68 个"调外音"全部由此而来，逐条判定虚增到 121 条，按局部和弦过滤后回落到 53 条真实无支持音）。判读顺序：局部和弦 → 曲风容许集 → 调外孤立音。
5. 理由写"为什么保留"：`仅主模型检出，Transkun 未报；左声道模型同报，当前和声 E 的和弦音，保留` 这类一句话即可。删音（`omit`）只在三种情况下才做：与前后拍明显重复的踏板残响倍频、同音高 70 ms 内的双击、与同拍其他声部直接撞半音且无任何模型支持。拿不准就 `keep`，待核计数本来就该诚实地显示在状态栏。
6. 写完跑 `--check`，再确认状态栏"N 处待核"与 `len(review)` 一致。注意：`review` 里的秒数是**成品起音时间**（`T[k]` 四位进位后三位小数），与 `--evidence` 打印的原始 `practice.json` 秒数可能差 1–3 ms；被并到同一格的音要按成品时间写。批量生成可用 `.local-work/gen_review_final.py` 的思路（组级判定 + 声道佐证自动拼理由），生成后人工抽查再填进 `<ID>_score.py`。

7. **支持判定的时间基准（2027-01-01 月光实测）**：`build` 会把音符 t 量化到网格 `T[tick]`，量化后的 t 与原始 Transkun 音常差 >0.07s——拿量化后的 t 去匹配 Transkun 会把「本来有支持」判成无支持（月光虚增 281 条 vs 真实 74 条）。写 review 生成器时用**未量化原始 t**（`audiotake.read_ticks` 的 raw + tick→raw 映射）判 `has()`，生成器范例见 `.local-work/gen_review_debussy.py` 的 `raw_supported()`。`review` 条目本身的 t 仍写成品（量化后）时间，build 断言只查成品存在性。
8. **谱面 `end` 必须等于录音实测时长（2027-01-01 Truth 实测）**：网格外推会让最后一音的释放时值 `e` 超出音频末尾；不要去抬 `duration`/`end` 迁就它（Truth 抬到 267.5 而音频 267.215，livecheck 收尾断言 `!playing && t===end` 直接超时）。`audiotake.build` 已把 `e` 上限夹到 `cfg['end']`，CFG 的 `end` 用 ffprobe 读出的实际时长写三位小数（Truth `267.215`）即可，livecheck 的 `duration-0.22` 收尾检查才不会越过音频边界。

## 6 · 练习段落 `lessons`

- 12–18 段，首段取引子，随后每进一个段落/换织体处起一段（副歌进入、留白小节、八度颤音、尾奏、终止和弦）。
- 每条都要能在成品里逐音对上：写清"哪只手、第几拍、什么音、练法"。先从 `takes/<ID>.json` 打印目标小节的 `pos`（0–15 或 0–11）与音名再落笔，不要凭印象。花水木的 18 条全部按这个方法写，逐条核对过。
- 音名用 `♯`/`♭`（`lessonPitches` 会在 C 调模式下自动移调）；休止小节要明说"第一拍完全休止，别补满"。文字给学生看，不写模型术语。

## 7 · 媒体、构建、页面

```powershell
.\.local-work\audio\Scripts\python.exe -X utf8 <ID>_score.py --media   # 读 recording/<ID>.m4a；生成 piano-c.mp3、.local-work/hands/<ID>/ 16 个 mp3
Remove-Item .local-work\hands\<ID>\*.wav                                 # 清 1 GB 左右中间 WAV（保留 mp3）
node build.cjs                                                           # 重新打包 player.portable.js（内含 takes/*.json 目录）
```

- `piano-c.mp3` 的移调量 = `-tonic if tonic<=6 else 12-tonic`（E→C 降 4 个半音：rubberband `pitch=0.7937…`；B→C 升 1 个半音：`1.059463094`）。页面用它给"C 调"按钮与学生版。
- 分手音轨由 `classical_stems.render(<ID>)` 生成：`left/right/low/high` × `''/-clean` × `''/-c`，共 16 个 mp3；它读 `takes/<ID>.json` 的 `tonic` 算移调量，所以**先有 take 再 `--media`**。
- 拍点灯：`classical.js` 的 `pulseLights` 共 16 格，`groupSize = 每小节 pulse 长度 / 4`（12 格 → 每拍 3 格、16 格 → 每拍 4 格、8 格 → 每拍 2 格）。新增 `ticks` 不为 8/12/16 的曲目时先改这里。改完必须 `node build.cjs`，`node handoff.cjs --test` 会回归其他曲目。

## 8 · 验收（全部要绿，结果要回读）

```powershell
node livecheck.cjs <ID>          # 原声、分手音轨、C 调、刷新、切歌；应打印 "<ID> · N bars, M notes, T s · recording, hands, C, reload & switch OK"
node cursorcheck.cjs <ID>        # 谱面光标与音频同步（seek、0.75x），px 差应 < 0.05
node handoff.cjs --test          # 19 项浏览器回归（含火花 huohua、其他旧曲）
```

- 改过 `classical.js` 时还要确认 `livecheck.cjs huohua` 仍通过、拍点灯 12 格与 16 格都对。
- 用 `.local-work/shot.cjs <ID> <秒> .local-work/<ID>/pageX.png` 截图人眼复核：顶栏按钮、状态栏（小节数/待核数）、拍号、拍点灯、和弦、练习提示、双手五线谱与首调数字、踏板。
- 听感只能靠人：至少由使用者听首尾、副歌进入和 2–3 个疑点小节。自动检查通过≠音高与分手全对。

## 9 · 收尾

1. 更新 `HANDOFF.md`（顶部新增本曲条目：素材、job、参数、构建命令、入口、验收结果）、`PROGRESS.md`（本曲小节）、`DESIGN-SYSTEM.md`（拍点/时值变化才写）、`skills/fretglass/references/sources.md`（素材链接、版本、限制）。
2. 提交前 `git status` 确认只含脱敏项目文件：**不得**提交 `player.js`、`player.web.js`、`.local-work/`、录音、模型、日志。要提交的是 `<ID>_score.py`、`takes/<ID>.json`、`player.portable.js`（重新构建）、`classical.js`（如有改动）、文档。用户约定：改动前先提交/打标签；提交后再 `git push origin wip/red-swan-movable-do`。
3. 交接只写：命令、覆盖范围、疑点、下一条动作。

---

## 当前目标队列

逐条状态见用户级 skill `C:\Users\23805\.workbuddy\skills\fretglass-audio-led-piano\SKILL.md` 与 `HANDOFF.md` 首屏；新会话接手时先读这两处，按队列顺序推进，完成一条更新一条。

## 排错表

| 现象 | 原因 | 处理 |
|---|---|---|
| `--beats` 后 `--probe` 四个 k 的 `median` 都 > 0.15 | 拍号不是 4/4，或录音有大量装饰音/自由节奏 | 换 `start_bpm`（60/80/90）重跑 `--beats`；仍不行就改用起音累计计数（参考 `.local-work/huohua/ticks_probe.py` 思路），把结果存成 `beats.npy` 均可，后续只读这个文件 |
| 段落起点不落在 4 的倍数小节 | 节拍轨丢拍/多拍，或小节线整体错一拍 | 看格号差 Δ 是否跳变；换 start_bpm 重跑，选段落自洽的那条；若整首只差一个固定拍，调 `phase` 加/减 0.25 |
| `assert tick[0] == 0` 失败 | 第一条起音被算到格 -1 | 检查 `phase` 是否写错（应 0.xx 且由 `--probe` 给出）；`read_ticks` 已整体平移，正常不会触发 |
| `AssertionError` 带 dict（音符不变量） | `touch/e` 越界或同手同音重叠 | 打印该音，核对是否 `end` 写短了（取录音完整时长）或录音起点前有前奏噪声导致 `t<0` |
| `review` 断言失败 `(bar,t,m,choice)` | review 里的秒数/小节/MIDI 与成品对不上（常见是被并格后时间变了） | 用 `--evidence` 或成品 JSON 重取该音的实际 `t`，或改小节号；`omit` 条目必须真的被删掉 |
| `ModuleNotFoundError: librosa` | 用了系统 python | 换成 `.\.local-work\audio\Scripts\python.exe` |
| `ModuleNotFoundError: piano_transcription_inference` | 跑 `side_channels.py` 的环境不对 | 用 `..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe` |
| `yt-dlp bilisearch` / 搜索接口 412 | B 站风控 | 用 curl + 浏览器 UA + `Referer: https://search.bilibili.com/` + `Cookie: buvid3=0` 调搜索 API |
| `livecheck` 报拍点灯数量不符 | `pulseLights` 仍按 12 格或 `ticks` 不是 8/12/16 | 改 `classical.js` 的 `groupSize = pulse 长度/4`，`node build.cjs` 后重跑 |
| `classical_stems.render` 报错找不到 `piano-c.mp3` | 没先 `--media` 或 tonic 写错 | 先跑 `--media`；`tonic` 用音级数（C=0…B=11） |
| 页面打开后无声音/404 | 媒体未生成或 `performance.m4a` 不在 `.local-work/<ID>/` | `ls .local-work/<ID>/ .local-work/hands/<ID>/`，缺文件重跑 `--media` |

## 已知局限（写进 HANDOFF，不要假装没有）

- 速度弹性大处（rubato、长音、装饰音）节拍轨会在局部压缩：火花 1646 组起音里 2 组把相邻起音并到一格；花水木 878 组里 26 组（59 个起音，最大跨度 0.24 s）被并到一格，导致 13 个起音相对模型原始时间偏移 > 100 ms（p99 = 106 ms，其余 90% 在 34 ms 内）。这是量化取舍，不是错音；可在交接里列为后续改进点（按局部相位重排格号）。
- 分手来自 `arrange.py` 的代价分割，是**估计**；左右声道模型对分手无区分力。页面状态栏已注明"指法为建议"。
- 和弦为音级模板自动估计，副歌密集处会把七音、九音当和弦音名称（如 `D#m7` 实为 `B/D#`），只作和声提示，`chords_per_bar=2` 比逐拍稳。
- 踏板是 ByteDance 模型的整曲估计，不是逐次踩放。
- `audiotake.py` 默认 4/4；其他拍号在 CFG 里传 `beats_per_bar` / `meter`（2027-01-01 已参数化，月光 9/8 验证过），`BEATS_PER_BAR` 常量不再需要改。古典 rubato 曲（月光）的网格质量天然低于流行曲（median 0.09~0.11 vs 0.03~0.06），和弦识别在琶音/多声部段落误差大——LESSONS 里要如实注明。

## 给下一个（更小）模型的提示词模板

> 在 FretGlass 项目根目录 `D:\项目库\1. Tool\FretGlass` 做《曲名》的录音直出钢琴谱。先读 `skills/fretglass/references/audio-led-piano.md`，照第 0–9 节做，不要跳步。素材是 B 站 BV……（或用户给的文件），ID 用 `xxx`。每首歌重新跑 `run.py dual`、`--beats`、`--probe` 自己解 `ticks/phase/fifths/tonic`，禁止照抄火花或花水木的常数。建 `<ID>_score.py`（照抄 `hanamizuki_score.py`）→ `--evidence` 写 `review` → 写 `lessons` → `--media` → `node build.cjs` → `livecheck.cjs` / `cursorcheck.cjs` / `handoff.cjs --test` 全绿 → 截图人眼复核 → 更新 HANDOFF/PROGRESS/sources → 提交并 push。遇到排错表的条目按表处理；表里没有的先在对话里说清楚现象再动手，不要改断言、不要动旧曲的 `takes/`。
