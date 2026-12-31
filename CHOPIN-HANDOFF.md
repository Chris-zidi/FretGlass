# 录音与钢琴练习交接

## 2026-12-31 · 指针与对齐复核

`node cursorcheck.cjs moonlight chopin bach genshin date` 从界面读指针坐标，检查同一小节中相同秒数走相同距离。等宽排版遇到变拍和自由速度会改变下一小节的走速。第 32 小节密集华彩按分屏阅读，不按相邻音距改变走速。改指针要同步检查踏板、换页、点击和小节循环。

- `.\.local-work\audio\Scripts\python.exe -B classical_recording.py --review` 只读缓存。月光分析音轨与播放器原声有 763 采样点的偏移（约 17.3 ms），已校正，四处弱起音仍按谱保留。改动后重新导出三声部和左右手。
- 夜曲仅完整演奏版第 13、21、24、29、32 节按本次演奏修订。第 32 节删去多出的一轮四音，224.35 秒暂定 B♭6，227.26 秒 C6。教学视频、慢练和全谱单独保留。改动后重新导出左右手。
- 《约会》三个 E5 改二重附点时值。原神回看亮键，116.962 秒保留 C3，122.08 秒没有补 E3。分歧复核见 MODEL-TRACK.md。

## 2026-12-30 · 五首原声

在 `D:\项目库\1. Tool\FretGlass` 运行。先执行 `node handoff.cjs`，再执行 `node livecheck.cjs date` 或 `node livecheck.cjs`。源链接和限制见 [资料表](skills/fretglass/references/sources.md)。服务只提供列在 server.cjs 的音频，不公开缓存和视频。

|入口|数据和原声|验收边界|
|---|---|---|
|[约会](http://127.0.0.1:48631/?song=date)|date.json，245.077 s，77 个教学小节，631 键，14 段|完整混音开头 C5、D5 弱起，0.748 s 两手合入。第 24 小节多一拍，第 25 小节转三拍，第 43 小节等待。第 75、76 小节 F3 与 F2 的泛音有歧义，保留为可选八度。|
|[原神主题曲](http://127.0.0.1:48631/?song=genshin)|genshin.json，130.80 s，52 小节，284 键|首段双手常速，按两升号用 1=D 记谱。第一遍在 7.7 s 开始截取。指法来自屏幕数字，熄灯和踏板分开。|
|[巴赫](http://127.0.0.1:48631/?song=bach)|bach.json，306.99 s，37 小节，1229 键|D 大调。反复展开。第 17、29 小节滚奏以原声为准，尾音跟视频一起收。|
|[夜曲](http://127.0.0.1:48631/?song=chopin)|chopin-full-live.json，248.491 s，34 小节，1294 键|选择「老师示范」回到原入口，或加 `&edition=opening`。变奏、九段慢练和 `&edition=score` 保留。|
|[月光](http://127.0.0.1:48631/?song=moonlight)|moonlight-live.json，约 331.57 s，69 小节，1144 键|默认原声，等速谱音可用 `&edition=score`。原声分三声部，旋律约 22.25 s 才进入。|

### 文件和复现

- 默认复用缓存。按需执行下方对应命令。全曲录音均留在 .local-work，放到别的电脑只拉 Git 不会带上音轨。月光用 moonlight/full-source.ogg，肖邦用 chopin/BV1EQUUzkEVd.m4a，巴赫和原神各用同名目录下的 source.m4a、keys.mp4，约会用 date/source.m4a。
- 夜曲、月光的原音先由和弦练习器后端 piano_amt 取候选，按同音高和时间顺序匹配谱面，再插值处理未命中的位置。分别有 617/628 和 819/823 组附近至少一个同音，不表示逐音正确。未匹配位置见各目录 synchronization.json。优先试听夜曲 13、21、24、29、32，以及月光 11、46、55、61 小节。全曲版指法与踏板是推断。保留 Mutopia 作者、改编和许可证信息。
- 约会的 piano.mp3 是合奏，isolated.mp3 是 Demucs htdemucs_6s 钢琴估计，分手从 isolated.wav 提取。原调 C，C 调版本不再次变调。约 129 s、209 s 和尾声可对听长音配器，分离结果会残留弦乐。第 75、76 小节左手低 F 在 231.081 和 234.943 s，约 175 Hz 的分量不足以确定另一次触键。没有实拍手和踏板。
- 新曲先重测调性、源视频指示灯和实际发声偏差。旧版的帧率、指法、曲式、小节和移调值皆不可照搬。检查 note.t < touch ≤ e，小节有静默时也保留完整时轴。修改 note.t、e、m、h 或录音后重做相应分轨。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
$audio = '.\.local-work\audio\Scripts\python.exe'
$amt = '..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe'
& $audio -B classical_audio.py --check-only
& $amt -B date_isolate.py --check-only
# 如需重建，先对单首运行 classical_audio.py 曲目ID，以下按曲目选择
& $amt -B classical_recording.py moonlight chopin-full
& $audio -B moonlight_voices.py
& $audio -B bach_score.py
& $amt -B genshin_score.py
& $amt -B date_isolate.py
& $audio -B date_score.py
& $audio -B classical_stems.py moonlight chopin-full bach genshin date
node build.cjs
node livecheck.cjs
node handoff.cjs --test
python -X utf8 skills/fretglass/scripts/run.py golden --brief
```

## 旧版教师练习与等速全谱记录

## 2026-12-30 · 第 7、32 小节逐帧对照

入口选 [颤音](http://127.0.0.1:48631/?song=chopin&edition=trill)、[第 7 小节合手](http://127.0.0.1:48631/?song=chopin&edition=variation&bar=7)、[八度过渡](http://127.0.0.1:48631/?song=chopin&edition=octaves&bar=32)、[华彩收尾](http://127.0.0.1:48631/?song=chopin&edition=fall) 或 [报数加速](http://127.0.0.1:48631/?song=chopin&edition=run)，点「原片对照」。按 0.5 倍练，点上、下一帧会暂停。切到 C 调自动收起实拍。全曲谱音版与拍摄片段的速度、音型和踏板不同，禁止套用。

| 片段 | 取帧范围（原视频秒） | 对上亮键的落键 | 亮键领先声音的中位数 |
|---|---|---:|---:|
| variation | 1089–1098 | 右 23 左 24 | 239 ms |
| trill | 1589–1596 | 右 23 | 237 ms |
| octaves | 2503–2509 | 右 4 左 9 | 220 ms |
| fall | 2551–2558 | 右 17 | 232 ms |
| run | 2641–2654 | 右 59 | 238 ms |

#### 哪些能确认

- 同版原视频上方是演示亮键，下方是手，原始 30 帧/秒，一帧约 33 毫秒。159 次亮键能与已有音高、起音配对。这项检查只验证选段内的亮键，指法和踏板需另外判断。合手有两个音共用同一画格。音频是主时钟，画格和录音间逐音插值，不把音频整段平移。
- 第 7 小节用 1515 秒片段中 1526–1540 秒的口述核验轻转手腕和第二次 G5 加重。两版先后两次 G5 间都灭灯六帧，约 0.2 秒。中间交替时指尖相互遮挡，教学动画从 2、3 过渡到 1、3，收尾回 2、1、2、3，重复 G5 换 4 指。只作为画面辅助的参考指法。左手多处实际亮键仅约 3–7 帧，松键与踏板余音分离。
- 第 32 小节 2527–2536 秒老师讲向右、左交替转动。前 11 组按 3、2、4、1 练。第 12 组起到收尾按 3、2、4、3、2、1、4、3、2、1、3、1、4、3、1、2、3 练。转向最高音及后面 B♭5、A♭5 有遮挡，不认定实际指号。run 留到 C5，完整末句见 fall。末段八度用 1、5，左手向高音移腕后保留后面三个和弦音。
- 原片没有拍到脚或真实踏板开关。踏板灯是录音推测。variation 的 16.200–18.617 秒跨入第 7 小节，切入时要显示已踩下。保留原合手估计和八度段原估计。三段单手用本机 piano_amt 在三个不同前置窗口复核，见下表，单位均为片内秒。高音自然延续可能被识别为延音，报数可能干扰识别。没有把脚动作当作视频识别结果。

| 片段 | 推测踩住的区间 |
|---|---|
| trill | 0.100–1.904、2.690–3.720、3.980–5.260。略过 2.310–2.580 的弱候选 |
| fall | 3.120–4.691、4.830–5.171、5.220–5.675、5.880–片尾 |
| run | 8.395–片尾。两处不稳定的短断点未做成换踏板 |

#### 复现与故障定位

chopin_frames.py 只读同版 1080p 原片，解析上方亮键，chopin-frames.json 记录 MIDI、手别、起帧与首个灭灯帧，帧号相对表中取帧范围起点。chopin_gestures.py 单独记录人工判断与踏板估算。chopin_score.py、chopin_lessons.py 重建动作和时间锚。复查时先看 .local-work/chopin/frame-audit.json、pedalaudit/*.npy，按需再用 ffmpeg 截手部。仅修改指法不用重新下载。禁止将视频、画格、音频、日志、密钥或 player.js 提交。其他曲子须重新测量亮键区域、帧率和音画偏差。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
# 只有缺片时取对应公开片段，保留 MP4 edit list，不把关键帧预滚当作有效画面。
foreach ($range in '1087-1101','1515-1568','1586-1599','2494-2547','2547-2561','2558-2641','2639-2657') {
  $name = '.local-work/chopin/video-0' + $range.Split('-')[0] + '.mp4'
  if (!(Test-Path -LiteralPath $name)) {
    yt-dlp --ignore-config --no-playlist --no-progress -f 'bv[height=1080]' --download-sections "*$range" -o '.local-work/chopin/video-%(section_start)05d.%(ext)s' 'https://www.bilibili.com/video/BV1hF4m1A7Hi/'
  }
}
.\.local-work\audio\Scripts\python.exe -B -X utf8 chopin_frames.py --preview
python -B -X utf8 chopin_score.py
python -B -X utf8 chopin_lessons.py
node build.cjs
node gesturecheck.cjs
node handoff.cjs --test
```

- 13 张分块对照图只放 .local-work/chopin/frames-*.jpg。server.cjs 只允许裁切后的对照图，不提供整段视频。若音频可用但图片 404，检查 48631 进程实际命令、目录和启动时间。计划任务重启后旧 node 有可能仍在占用端口，要确认监听者身份。查看 node handoff.cjs 是否为 210 个资源，node gesturecheck.cjs 输出 Gesture OK。
- 调时钟时检查 classical.js 的 teacherMap 正反向映射。动作计算见 motion.js、hands.js。踏板时间在 pedal.js 的 syncPedal，收尾未拍到松开显示片尾。不能用录音余响延长实体按键。按钮和手部视角复用同一套键盘模型。

## 2026-12-29 可用入口

- 目录 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`。先运行 `node handoff.cjs` 检查当前版本和本机音频，再运行 `node classicalcheck.cjs`。页面通过计划任务 FretGlass Service 提供，读取 player.portable.js。
- [夜曲开头](http://127.0.0.1:48631/?song=chopin) 和 [第 5–8 小节](http://127.0.0.1:48631/?song=chopin&edition=variation) 采用老师原声。[全曲 34 小节](http://127.0.0.1:48631/?song=chopin&edition=score) 使用参考谱和钢琴采样。
- [月光第一乐章](http://127.0.0.1:48631/?song=moonlight) 和 [旋律入口附近](http://127.0.0.1:48631/?song=moonlight&bar=5) 使用参考谱和钢琴采样。两个下拉框分别控制声部和练习段落。左手与右手只听按钮仍保持完整谱面，单练声部会同时筛选谱面与声音。

## 源谱和生成

- [Orchestrion Rolls · 肖邦降 E 大调夜曲](https://rolls.orchestrion.app/s/chopin-nocturne-op9-2/) · Mutopia 1590，Renato Biolcati Rinaldi 据 G. Schirmer 1881 制谱。[MXL](https://rolls.orchestrion.app/scores/chopin-nocturne-op9-2.mxl) 存入 `.local-work/chopin/mutopia.mxl`，运行 `python -B -X utf8 chopin_score.py`。练习版改编时值、双手、力度与装饰音，沿用 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。[教学视频](https://www.bilibili.com/video/BV1hF4m1A7Hi/) 原声只保存在本机，含开头 0–33 秒、第 5–8 小节 1073.54–1108.30 秒，以及下表九段。全曲 34 小节采样版另计。
- [Orchestrion Rolls · 月光奏鸣曲第一乐章](https://rolls.orchestrion.app/s/beethoven-moonlight-sonata-1/) · Mutopia 276，Stewart Holmes 据 Berners 1908 版制谱，A. Winterberger 编订。[MXL](https://rolls.orchestrion.app/scores/beethoven-moonlight-sonata-1.mxl) 存入 `.local-work/moonlight/mutopia.mxl`，运行 `python -B -X utf8 moonlight_score.py`。练习版改编连音、声部、练习手别、力度与和声，沿用 [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/)。没有指定演奏录音。转换时按 voice 和 backup 处理复调，同键合并后保留每个原声部时值。

已生成的 JSON 随仓库分发。在本地有 MXL 时直接复用，只有缺失时才取同版源谱。SHA256 前缀应为肖邦 2F716C33D06F，贝多芬 285E37F27264。上游改变时先比对小节、声部和 divisions。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
New-Item -ItemType Directory -Force .local-work/chopin,.local-work/moonlight | Out-Null
if (!(Test-Path .local-work/chopin/mutopia.mxl)) {
  curl.exe -fsSL 'https://rolls.orchestrion.app/scores/chopin-nocturne-op9-2.mxl' -o .local-work/chopin/mutopia.mxl
}
if (!(Test-Path .local-work/moonlight/mutopia.mxl)) {
  curl.exe -fsSL 'https://rolls.orchestrion.app/scores/beethoven-moonlight-sonata-1.mxl' -o .local-work/moonlight/mutopia.mxl
}
python -B -X utf8 chopin_score.py
python -B -X utf8 chopin_lessons.py
python -B -X utf8 moonlight_score.py
node build.cjs
node classicalcheck.cjs
```

本机录音源为 [BV1hF4m1A7Hi](https://www.bilibili.com/video/BV1hF4m1A7Hi/) 的公开音轨。若需要重建分手音频，确认 .local-work/chopin/source.m4a 为同一版 2672.69 秒，调用含音频依赖的环境。原声、音轨、测听、录制、缓存均不入库。

```powershell
if (!(Test-Path .local-work/chopin/source.m4a)) {
  yt-dlp --ignore-config --no-playlist --no-progress -f 'ba[ext=m4a]' -o '.local-work/chopin/source.%(ext)s' 'https://www.bilibili.com/video/BV1hF4m1A7Hi/'
}
.\.local-work\audio\Scripts\python.exe -B -X utf8 chopin_score.py --audio
.\.local-work\audio\Scripts\python.exe -B -X utf8 chopin_lessons.py --audio
node build.cjs
node handoff.cjs --test
```

## 夜曲校对边界

- 44 分钟教程穿插讲解。0–33 秒对应弱起、第 1–4 小节及第 5 小节落点，chopin.json 共 131 次落键。首音 B♭4 在 0.694 秒，1.491 秒双手落 G5 和 E♭2。第 2 小节 10.109 秒起有回音。piano_amt 初稿 238 个候选，Basic Pitch 48 个旋律候选中 46 个同音高在 ±80 毫秒内吻合。这个比例仅是两个模型之间的一致性，重叠泛音需要按谱和录音核查。
- 1073.54–1108.30 秒对应第 5–8 小节，带前后接句，chopin-var.json 共 170 次。chopin-performance.json 存片内秒数，48 个左手八分音位置、71 次右手落键及踏板候选。每段的引入音合并到首个练习小节，切换时仍显示原小节号。第 7 小节 17.783–17.828 秒相邻音约隔 45 毫秒，起音仍有约 20 毫秒不确定性。分离借用 split_hands.py 的谱面引导掩膜，同音或踏板共鸣可能串音。
- chopin-score.json 按 12/8 处理，四分音符每分钟 66 拍。全曲 1,298 次落键，约 194.91 秒。第 17–20 小节参照第 9–12 小节，第 21–24 小节回主题。第 32 小节华彩保持一个小节，按屏幕分片。第 33→34 小节同键 B♭3 延音没有重拨。全谱装饰音、速度、手别和指法为练习建议。原声踏板由模型估计，全谱按谱面踏板。
- 第 7 小节已复核，详见下表。备选片段索引在 .local-work/chopin/segments/timeline.json。563.96–583.25 秒可对比第 1–2 小节复弹，1506–1545 秒听颤音讲解，2248–2301 秒有右手快句，2470–2523 秒有尾段双手慢练。未经验证的片段不要拼入原声。

## 九段教学索引

按原视频秒数截取。合手段提供原调、C 调和分手听，单右手段只生成原调与 C 调。所有片段分开练习，中间的讲解没有塞进播放器。切段后点「循环这一步」会直接开始播放。

| 入口 | 视频秒数 | 手别 | 落键 | 步数 | 边界 |
|---|---|---|---:|---:|---|
| [第 7 小节 · 右手颤音](http://127.0.0.1:48631/?song=chopin&edition=trill) | 1590.020–1595.495 | 右手 | 23 | 2 | 右手单独示范，尾音 C5 后切开讲解 |
| [第 11–12 小节 · 双音与低音](http://127.0.0.1:48631/?song=chopin&edition=harmony) | 1940.100–1955.460 | 合手 | 72 | 3 | 末拍不全，讲解前停 |
| [第 26–27 小节 · 右手回音](http://127.0.0.1:48631/?song=chopin&edition=leap) | 2251.160–2256.990 | 右手 | 9 | 2 | 第 26 小节尾到 27 开头 |
| [第 27–28 小节 · 合手落点](http://127.0.0.1:48631/?song=chopin&edition=join) | 2283.390–2299.790 | 合手 | 55 | 3 | 第 27 小节后半至 28 的片段 |
| [第 30 小节 · 慢速合手](http://127.0.0.1:48631/?song=chopin&edition=climb) | 2481.035–2492.135 | 合手 | 49 | 3 | 低音定拍后叠右手 |
| [第 31–32 小节 · 八度与琶音](http://127.0.0.1:48631/?song=chopin&edition=octaves) | 2495.083–2508.880 | 合手 | 45 | 3 | 第 31 小节第二大拍至华彩前 |
| [第 32 小节 · 华彩收尾](http://127.0.0.1:48631/?song=chopin&edition=fall) | 2551.340–2557.680 | 右手 | 17 | 2 | 下行到解决音，接句归入第 32 小节 |
| [第 32 小节 · 老师报数加速](http://127.0.0.1:48631/?song=chopin&edition=run) | 2641.855–2653.880 | 右手 | 59 | 4 | 老师报数，转向后在讲话前停，完整收尾听上一段 |
| [第 33–34 小节 · 回到主和弦](http://127.0.0.1:48631/?song=chopin&edition=home) | 2655.270–2662.490 | 合手 | 31 | 2 | 只到第 34 小节首个和弦 |

- chopin_lessons.py 的输入为原视频绝对秒数。生成的 chopin-lessons.json 存各段 offset 及相对起音，谱面、动作、报数与循环共用片内时间。重建后运行 node build.cjs。清单里的 id 或手别变更时需重启 FretGlass Service 才能刷新 server.cjs 的白名单。4 段单手各 2 个音频，5 段合手各 18 个，共新增 98 个，node handoff.cjs 计入对照画面后应读到 210 个本机资源。
- 华彩报数原声保留老师的英文数拍。前 11 组完整弹 B6、B♭6、C7、A6，第 12 组弹 B6、B♭6 后转向 D7。下行老师两次示范此处均记 C6，全谱对应位置为 B5，保留差异。想听无报数版本可选谱音对照。单手示范的和声供参考，时值为练习近似，不能按柱长当作持键时间。

## 第 7 小节逐音表

[合手定位](http://127.0.0.1:48631/?song=chopin&edition=variation&bar=7) 对应原片 1073.540 秒起的变奏，[单手定位](http://127.0.0.1:48631/?song=chopin&edition=trill) 对应 1590.020 秒起的另一遍示范。以下两列都写原视频绝对秒数。两遍右手顺序一致，速度不同。指法是练习建议，可逐帧查看原片，部分指尖被遮挡。

| 序号 | 音名 | 合手原片秒 | 右手原片秒 | 建议指号 |
|---:|---|---:|---:|---:|
| 1 | E5 | 1090.116 | 1590.137 | 1 |
| 2 | F5 | 1090.387 | 1590.378 | 2 |
| 3 | G5 | 1090.568 | 1590.537 | 3 |
| 4 | F5 | 1090.704 | 1590.684 | 1 |
| 5 | G5 | 1090.846 | 1590.787 | 3 |
| 6 | F5 | 1090.948 | 1590.849 | 1 |
| 7 | G5 | 1091.048 | 1590.959 | 3 |
| 8 | F5 | 1091.129 | 1591.046 | 1 |
| 9 | G5 | 1091.217 | 1591.129 | 3 |
| 10 | F5 | 1091.323 | 1591.212 | 1 |
| 11 | G5 | 1091.368 | 1591.284 | 3 |
| 12 | F5 | 1091.477 | 1591.385 | 1 |
| 13 | G5 | 1091.563 | 1591.456 | 3 |
| 14 | F5 | 1091.673 | 1591.563 | 1 |
| 15 | G5 | 1091.744 | 1591.654 | 3 |
| 16 | F5 | 1091.833 | 1591.746 | 2 |
| 17 | E5 | 1091.926 | 1591.856 | 1 |
| 18 | F5 | 1092.026 | 1591.971 | 2 |
| 19 | G5 | 1092.198 | 1592.117 | 3 |
| 20 | G5 | 1092.791 | 1592.667 | 4 |
| 21 | D5 | 1093.397 | 1593.215 | 2 |
| 22 | E♭5 | 1094.022 | 1593.836 | 3 |
| 23 | C5 | 1095.873 | 1595.317 | 2 |

- 用原音轨 0.25–0.66 倍慢放，对比 piano_amt 候选、起音频谱与另一次右手示范。第 10、11 音合手片内 17.783、17.828 秒有独立起音，保留 45 毫秒的间隔。表中三位小数供定位，实际起音估算仍有约 10–20 毫秒误差。
- 过去跨手相差不足 40 毫秒就吸到同一点。仅本小节改为 5 毫秒，第 6、19、20 音恢复至片内 17.408、18.658、19.251 秒。第 19、20 音同为 G5，必须松开重弹。motion.js 使用同一组推荐指法，避免手型因两次速度不同而反复换指。
- 本机候选见 .local-work/chopin/late*.json 和 segments/var_amt.json。网页对听选段在 .local-work/chopin/ear-{variation,trill,run,join,climb,home}{0,1}.webm，0 是原声，1 是采样谱音。原声与谱音音量、余响不同。不要上传这些文件。

## 月光声部和验收

- moonlight.json 按 2/2，四分音符每分钟 54 拍，69 小节共 306.67 秒。XML 有音高音符 1,183 条，合并 15 条延音线续音、24 个同键重合后共 1,144 次落键。旋律 150、三连音 800、低音 218。三个数字含共享音，合奏只按一次。旋律从第 5 小节约 21.11 秒进入。原谱无逐次踏板标记，不生成踩放时间。
- 分层用 voice 和手别规则分别计算。只练三连音时共享音切换到原内声时值和力度。换位时 touch 控制实体手离键，soundEnd 允许旋律持续到记谱时值或同键再击。分手与分声部的含义不同。第 59 小节大九度保留原落点，够不到可拆开弹。
- 原调用四升和三降调号，B♯、C♭ 等按字母和升降决定谱面八度。月光移调为 C 小调，夜曲移调为 C 大调。全谱音高按 XML，练习显示简化了部分声部、连线与节奏，正式读谱以参考版为准。
- node classicalcheck.cjs 覆盖实际页面刷新、各小节、实测输出波形、分手音轨、变奏循环、单声部、移调、后段采样、切回森林小屋。成功时有三行 OK，第一行需包含 23 次右手落键、9 段、10 条分手音轨、12 组报数。无声先检查 48631 返回的 player.js 是否等于磁盘 player.portable.js、音轨 Range 206 和 piano-pro-bank.json。
