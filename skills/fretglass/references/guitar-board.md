# 电吉他动态指板跟练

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
