# 电吉他动态指板跟练

## 整扫到双音

适合习惯按完整和弦的弹唱者。先查同版谱和分轨缓存，确认拍号、每次换和弦的时间、调弦、转调与是否有实拍证据。不要把一首歌的变调夹和强拍套到另一首。

1. **弹唱整扫**。优先常用开放和弦，整首先给完整形状、扫弦方向和落点。核对原和弦构成音和最低音。省音或改低音须有说明。鲁夫特旧版夹 1 品，先练 Cadd9 → D/C → G → Em7，前 8 小节无名指一直按相对 2 弦 3 品。6/8 单和弦小节先扫 1 和 4，多和弦小节跟实际变化，51、52 小节按 1、3、5。A♭/D♭ 简化为 G 手型，省去指定低音；D♭maj9 用 Cadd9 手型，省大七音。
2. **局部拨弦**。完整手型留在指板作半透明底形。右手先减到最高三根可弹弦，再减到双音。开头从 3 到 1 弦的相对品依次为 033 / 232 / 033 / 033，只留高两弦时是 33 / 32 / 33 / 33。实弹估计逐组等音换弦，保留 MIDI 八度、起止和音数。同次拨弦不能并用一根弦。菱形为底形外音，需要临时移指。只有同指同弦同品且横按覆盖相同才提示保留。无固定指、全手保留、结尾分开。
3. **原版 TAB**。回到原谱绝对品位，保留推滑弦和休止。录音无法唯一确定弦品或真实指法。区分模型估计、练习编配、原音轨和钢弦采样示范。原谱没有吉他时不得伪造原声落点，补配只在练习里显示。旧版第 46–53 小节为可选伴奏。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
node gripaudit.cjs
python -B -X utf8 skills/fretglass/scripts/run.py grips luft_grips.config.json
node build.cjs
python -B -X utf8 skills/fretglass/scripts/run.py grips
```

- 入口 [整扫示范](http://127.0.0.1:48631/?song=luft&view=guitar&listen=guide&bar=1)、[实弹估计](http://127.0.0.1:48631/?song=luft&view=guitar&mode=partial&bar=1)、[双音](http://127.0.0.1:48631/?song=luft&view=guitar&mode=partial&strings=2&bar=1&listen=guide)、[原版](http://127.0.0.1:48631/?song=luft&view=guitar&mode=original&bar=1)。三弦用 strings=3。切练法保持位置、循环和听音来源。只有选“练法示范”才随模式换采样音。
- 预检新曲时复制 `luft_grips.config.json`，相对该文件指定三个 JSON。score 提供 duration 和 bars，每个小节有 bar、at、pulse、chords、chordTimes，时间单位秒。guitar 提供 tuning（1→6 弦空弦 MIDI）和按起音排序的 notes（t、e、m、s、f 为起止、MIDI、1 起算弦号和绝对品）。grips 以原和弦名索引，name 是手型名，frets、fingers 均按 6→1 弦，x 不弹，0 空弦，指号 1 至 4。简化写 simple 与 note，配置的 simplified 也列出替代手型。beats 从 0 起算。本预检只接受六弦、单字符品位和 gripaudit.cjs 中已有和弦类型，超出先扩展验证器，不能跳过。
- `node gripaudit.cjs 新曲.config.json` 只预检，不发布。Luft 样本为 53 小节、74 处、34 型、109 扫、236 组、662 音，153 音在底形外。这些是结构计数。若出现不可换弦，先回查变调夹、音区和原谱，禁止删音移八度来过检。套用 `luft_practice.cjs` 调 `grip_engine.cjs` 的 makePractice，把歌曲自身节奏和手型交给它，复用 grip_view.js 与原始播放时钟。新歌需自己接页面与测试，不能直接覆盖旧曲数据。
- `grips` 不带参数跑鲁夫特静态核对和真实浏览器。应出现 Luft grips OK、1089 attacks 和 mobile touch。用 gripcheck.cjs 的逐组断言验双图、留指、休止、试听和窄屏。自动计数不能当作听辨准确率。

## 手型外音

先看当前变调夹下的建议按法。手型外音只指这一个弦品落在完整手型之外，可能仍是和弦内音。不要按“音错了”自动删除，也不要把整扫时的留指套到临时手型。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
python -B -X utf8 skills/fretglass/scripts/run.py outside
```

- 仅用于已缓存的鲁夫特旧版 P1，需 48631 网页、音频环境与 FFmpeg。命令依次执行 `luft_outside.py --check`、`griphear.py`、`node outsidecheck.cjs --table`。分轨与表格在 `.local-work/luft/evidence/`，保留在本地。已发布证据是 luft-outside.json。只做网页回归可直接用 `node outsidecheck.cjs`。
- 复核。两声道分别取能量，六频带对齐保调 0.65 倍，核基音、泛音、前后能量、前一拨延续、邻音与八度、钢琴和其他分轨。YourMT3+ 的两个输入共用模型，慢放也来自同一份演奏。都不能当成额外独立投票。依 listen.csv 从头听 listen.wav 每对参考音与吉他片段，单独比较同一拨的每颗音。程序能产生试听材料，不能代替复听。112 个待核不等于 112 个错误。
- 手型。按 strokeId 和 MIDI 关联旁证。以本次实际拨的弦品索引临时左手形状，模板见 luft_excursion_shapes.json。6→1 弦写品位和指号，最后可加 3-1 表示 3 弦上的指头一直横按到 1 弦，即使 1 弦还按着更高的音。空弦指号 0。单手最多跨四个相邻品位。核对每一拨所有同时音和按住未弹的弦，某指横按不可压掉空弦。原手型与临时形状作正反比较，另按实际前后拨弦分别比较。换指、横按范围变化和单纯同音都不能直接叫留指。
- 页面。打开 [第 2 小节小指](http://127.0.0.1:48631/?song=luft&view=guitar&outside=2)，查看连着弹和从和弦两种提示。第 2 小节第 9–15 拨保留食指小横按、中指与无名指，小指交替。第 35 小节 [外音 134](http://127.0.0.1:48631/?song=luft&view=guitar&outside=134) 验证松小指露出横按。第 42 小节 [外音 151](http://127.0.0.1:48631/?song=luft&view=guitar&outside=151) 可用相对 4 弦 4 品和 5 弦 5 品就近换弦。实弹估计仍保留原来的 5 弦 9 品、4 弦空弦。听单音使用钢弦采样，循环使用吉他分轨。预备和回位不增加发声音符。
- 换歌。先预检新曲配置，再为该曲生成独立证据和手型模板，按 `planExcursions(practice, templates)` 验证手型。必须替换来源、实际调弦、品位范围、拍速、录音时轴、手工特例和计数。新曲不得直接跑鲁夫特 outside 作为验收。

## 最短可复用流程

在 D:\项目库\1. Tool\FretGlass 工作。服务已在线就复用。离线时在项目目录运行 node server.cjs --open。默认页保留钢琴，直接查吉他用 http://127.0.0.1:48631/?song=red 。

以下命令在 PowerShell 使用。变量 $score 或 $source 传入用户实际文件路径。先用已有谱、同版本检索结果和 .local-work/jobs，避免重复分离。只有校音和对齐有需要时才重跑模型。

~~~powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
$runner = 'skills/fretglass/scripts/run.py'
python -X utf8 $runner board $score
~~~

- GP 优先，保留弦品、调弦、和弦及推弦曲线。已有 MIDI / MusicXML 也能检查。board 经真实网页导入，默认检查当前音轨，最多 2500 组，输出摘要和 .local-work/board-import.png。多轨时单独检查实际主奏轨。纯吉他 MIDI 自动进入吉他模式。没有明确弦品的选弦是建议。
- 只有音视频才走下面的分支。先查中日英同版本谱和缓存，核时长、片段边界、调性、速度与伴奏。教学口播先 lesson。截段可加 --start 秒 --duration 秒，时间从截段零点计算，所有分轨用同一段。不要把歌名当作缓存键。

~~~powershell
python -X utf8 $runner inspect $source
python -X utf8 $runner guitar $source --brief
# 将上一步末行的实际 Practice.mid 路径作为 $score，跳过 Cached 前缀。
python -X utf8 $runner board $score
~~~

guitar 从相同版本的任务缓存复用，分离用 htdemucs_6s，候选用 Basic Pitch，大于 10 秒才运行 BTC。若同任务有 .local-work/bp.json 和 btc.json，board-midi.cjs 将候选和弦写入派生文件 .local-work/boards/内容摘要/Guitar.mid 的 FG-BTC 标记，校验 MIDI 音高、起点、时长回读一致。只处理同任务生成的 Practice.mid，原文件不改。新文件仍需在用户练习页导入，自动检查只在独立测试页运行，不自动发布课程。MIDI 提供谱音，原声对齐、编配、推弦和音色仍需按实际录音复核。

## 逐音复核与交接

- 先核原录音、分轨及播放器文件的截段、采样率、时差。按左右声道分别看泛音，检测回声后再判断是否有独立起音。用保调慢放复听。推弦只改音高与弦线，滑弦沿品位移动，两者可以叠加。峰值、回落、左右声道回声都不能直接算一次拨弦。实录没有独立选弦证据时，标为建议。疑点留问号。
- Red Swan 专用命令为 python -X utf8 $runner redcheck，可追加本机原始 WAV 路径。复用 .local-work 下的 mix.wav 和 lead.wav，核对 156–185 秒，输出 .local-work/red-review/notes.csv。分轨和原声前三候选的覆盖只用于查冲突。换曲重新估算时间和声道，禁止复用数值。
- Red Swan 的人工校订写入 revise_run.py 后运行 python -X utf8 revise_run.py，重跑 redcheck、build、board、wave。波形和钢琴分手试听分开测试。保留 v3 供比较，绝不使用旧 player.portable.js 覆盖并行修改，合并源文件后重新构建。

## 显示规则

- 电吉他练习页取消模拟手和跟随镜头。琴头在左，琴身在右，1 弦在上，整曲品号固定。fretting.js 按整段优化换把，fretboard.js 复用同一指板，study.js 联动上方和声、参考指型、当前音角色、换把方向和下方连续 TAB。
- 青色轮廓按各弦实际音域平滑移动，金色圆点只标当前发声，金色虚线圈预告下一单音。青色实心为根音、空心为和弦音，暗色为调内音，外围小圈为把位外的和弦音。没有和声依据时显示同名音。推弦跟随曲线，区分原始品位和弯音后音名。跳转、慢放、暂停、A/B 复现同一时刻。
- Red Swan 的 A♭ 大调、五声音阶 CAGED 轮廓、和弦与手工推弦是该曲分析。新曲按实谱选弦品，先核调性再加特定音阶。没有可靠调性时只显示实测范围。和弦来源区分原谱、BTC 与同响推测。N 为未识别，不能补成确定和弦。跨段重复、推弦、快速跨弦和低置信度音单独复核。

## 回归及证据

改前端先 build，再运行 board 和 stagecheck --brief。只查新谱可直接 board $score。改时钟或音频再运行 wave。改钢琴或共享代码再跑 golden --brief，禁止覆盖钢琴基准。触控改动用 node ipadcheck.cjs。--brief 将长日志写在 .local-work/checks，检查失败看相应末尾，保留必要摘要。

~~~powershell
python -X utf8 $runner build
python -X utf8 $runner board
python -X utf8 $runner stagecheck --brief
python -X utf8 $runner wave
python -X utf8 $runner golden --brief
~~~

board 无参数检查 Red Swan 当前版全部弦品、四个 0.35× 分句循环、11 个换把采样、推弦位置、半速原声、A/B 回环、暂停、全屏、钢琴往返及 GP 同响。wave 通过真实页面录制谱音波形和指板首帧，首音已预显，单独处理。只能证明谱音相对谱和画面的同步，不能等同识别准确率。交付时报告实际入口、验证范围、差异片段与下一步，不输出逐帧记录或整个模型文件。
