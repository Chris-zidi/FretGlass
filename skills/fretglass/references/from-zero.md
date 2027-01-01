# 从一份素材到可练的曲子

钢琴先看 [最简分手和逐音证据](simple-piano.md)，先核一小句。原候选、教学取舍和实际演奏证据分开记录。

在 FretGlass 项目根目录运行。交接时可先复制[标准提示词](prompts.md)，再按需读单一分支。例子以 PowerShell 为准。

## 给下个助手的短指令

> 在 FretGlass 做这首曲子。先核对用户指定的版本、演奏者和范围，优先复用本地缓存及同版谱。按本文选命令，先交本地草稿。听首尾、反复或换段、所有疑点，核对分手或弦品，写出证据与尚未确认项。每首录音独立对齐。只读摘要、疑点和相邻小节。按实际演奏写练习，运行页面验收。保存接力记录，不上传音视频、模型或个人路径。

## 0 · 先明确用哪一版

1. 读 `HANDOFF.md` 第一屏，执行 `node handoff.cjs`。先查 `recipes/`、`takes/`、`.local-work/` 和 `references/sources.md`。只想重验现有曲时，直接跳到第 5 步。
2. 记下曲名、编曲或演奏者、选段、调号、拍号和首尾。先找同版谱，再找作曲者、剧名、别名的中日英文谱。分别标明谁提供音频、谁提供音符、谁提供分手。用开头低音、第一乐句、反复顺序、末尾和弦排除错版。两个录音不能共用秒数。
3. 新素材先查 `python -B -X utf8 skills/fretglass/scripts/run.py inspect "D:\曲目\演奏.wav"`。已有文件优先。视频只用公开可取或用户提供的素材。先裁清前奏、片尾和慢练讲解的边界，保留原件与裁切起点。

## 1 · 选择一条路径

|输入|在 `python -B -X utf8 skills/fretglass/scripts/run.py` 后追加|判断和下一步|
|---|---|---|
|双行钢琴谱和实际演奏|`take`，见下节|按写定节拍和实录起音对应。可生成网页练习|
|钢琴录音，无可用谱|`dual "演奏.wav" --brief`|ByteDance 与 Transkun 互证。对输出的 practice.json 跑 `preflight "路径"`，看 piano-practice.md。先核小节，不能把估算的双轨再当作独立参考|
|弹唱或伴奏减弦|`grips 新曲.config.json`，没有弦品先 `guitar` 或 `board`|从完整手型到三弦、双音，核对实弹估计，再回无夹 TAB。先读 guitar-board.md 的「整扫到双音」|
|吉他独奏|`guitar "演奏.mp4" --brief`，再 `board "生成的Practice.mid"`|有 GP 直接 `board "曲谱.gp5"`。只用固定指板和连续 TAB，查 guitar-board.md。滑弦跟连续音高，推弦核起点、峰值、回落，揉弦核中心和幅度。弦品无实拍须标建议|
|钢琴、吉他、鼓、弦乐混录|`ensemble "演奏.wav" --brief`，再 `layers "分轨目录"`|统一时间原点。混音与钢琴轨复核，鼓点对强拍，铺底与编配建议分开，见 workflows.md|
|口播教学|`lesson "课程.mp4" --brief`|先分讲解、常速、慢练。仅对目标示范追加 `--start 42 --duration 16` 等实际边界。键灯坐标、指法、拍点须重新标定|

## 2 · 有谱加演奏的固定命令

本机已有项目音频环境、和弦练习器的 piano_amt、FFmpeg 含 rubberband、Node 和 Chrome。环境不全先看 `practice_take.py` 顶部 AUDIO 和 AMT。示例路径只换成自己的文件，ID 用全新的小写字母开头，2–49 位，只含小写字母、数字和短横线。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
$fg = 'skills/fretglass/scripts/run.py'
python -B -X utf8 $fg take new-piece --score "D:\曲目\双手.mxl" --audio "D:\曲目\演奏.wav" --title "曲名" --clips
```

- 首次运行到 3/3 和 `Draft ready` 即有本地草稿，网页未更改。支持两谱表 MusicXML/MXL 或双音轨 MIDI。统一调号、2/4、3/4 或 4/4，首拍有起音。缺调号时查清首调的 1 后传 `--key Bb` 等。MIDI 需含拍号，默认低平均音轨为左手。弱起、变拍、华彩、装饰音、重复错序或多声部混在一轨时先人工整理段落。勿强行套 4/4。
- 播放与重算使用项目 `.local-work/new-piece/`。`recipe.json` 保存源录音指纹、和弦与课程，`score.json` 记录谱面，`practice.json` 是本次生成的小节、手和按键。每次修改配方后按 ID 重跑，不要编辑会被覆盖的 practice.json。换音频或版本请用新 ID。
- 缓存复跑用 `python -B -X utf8 $fg take new-piece --clips`。`practice.log` 的末尾包含失败步骤。`amt.json` 是主识别，已有本地权重时 `poet-review.json` 才提供第二组候选。缺第二组不能声称双模型确认。

## 3 · 只把有分歧的地方交给模型复核

1. 打开 `take-review.json`。`missing` 是 [小节, 原录音秒, MIDI 音高]，表示在前后 80 毫秒内没有同音候选。`extraCandidates` 是主模型多报的 [秒, MIDI]。`groupsWithoutAMT` 是整组缺证据的小节。`medianMs` 仅为已配对键到组内起音的中位差。都不能用于计算准确率。
2. `review-clips/index.txt` 列出缺证据的音和两个模型都报的额外候选，先导出前 12 个 0.65 倍速保留音高的 WAV。只认本次索引，编号大于 12 的位置按录音秒复核。`ffmpeg -v error -ss 41.8 -t 2.8 -i .local-work/satie/piano.wav -af atempo=0.65 .local-work/satie/spot.wav` 是另取一个窗口的例子。换窗口时用新文件名。
3. 比较前一拍、当前拍、下一拍。重音错位先核版本、调和反复。低音疑点查前一个低八度的倍频和踏板尾音，单次能量峰不能证明重新落键。错音仅在实录和谱、第二模型或画面有相应证据时处理。没有证据的音按谱保留并列待核。
4. 双谱表和真实分手可能不同。用键灯与手部画面按小节、拍、MIDI 对应，交叉、换手和旋律内声单独查。仅键灯无法证明具体用指。`recipe.json` 的单个 `takes` 成员可加 `"variants":[[19,1,59,52,0,5]]`，依次为小节（从 1）、拍内位置（从 0，以四分音符为单位）、原音、实录音、左 0 右 1、建议指法。只改手时新旧音相同。这个例子仅属于 Olga。缺音或加音须在该版本独立 score 副本修订，并检查时值、连音及分手表，不能强行复制到其他演奏。
5. 匹配不到首尾、超过 10% 起音组缺主识别或超过 18% 键缺证据会中止。先对版本与谱，再看录音，不能降低阈值求通过。程序通过仍须复听。

## 4 · 从谱面变成教学

读 `texture.json` 的 `kind`、`relay` 和相邻小节。练低音落点 → 和弦功能及色彩 → 伴奏节奏 → 旋律分层 → 合手与变奏。遇到手的分工交换，提前一小节提示，安排三小节循环。自动每八节一段和和弦名只供起稿。在配方中订正 `chords`（每小节一项）与 `lessons`（[起始小节, 标题, 具体练法]）。小节内多次换和声需另做拍内和弦时间表。原声、分离估算、踏板推测、指法建议分别说明。

## 5 · 本机发布和验收

```powershell
python -B -X utf8 $fg take new-piece --publish
python -B -X utf8 $fg take new-piece --check
```

- 保持原服务 http://127.0.0.1:48631/ 在线。若未运行，在本机用 `Start-ScheduledTask -TaskName 'FretGlass Service'`。`--publish` 生成 takes 下的练习谱、分手音轨和播放器并跑实测，只写本机。`--check` 重算比对发布谱并重测真实页面。看到 `PASS` 和专属地址后，再核首中尾、分手听感、慢放和切歌。不匹配先比较本地 practice.json 和 takes 下的谱，查线上文件是否与磁盘一致。
- 改公共播放器后跑 `node handoff.cjs --test` 和 `python -B -X utf8 $fg golden --brief`。不能重写 Small Happiness 基准来消除失败。新来源写回 sources.md，更新 HANDOFF、PROGRESS 和涉及的界面规范。仅提交脱敏后的项目文件。音频、视频、模型、日志、包含个人路径的本地配方均留在本机。

## 6 · 复听与分手复核

- `--clips` 输出 review-clips/levels.json。基频附近的双声道振幅取起音前 420–40 毫秒和起音后 45–425 毫秒，单位为相对数字幅度的 dB。仅供同一方法比较。lowerOctaveSec 提示最近 1.65 秒可能有低八度。先听原速与慢速，再比同版的相同低音和重复乐句，检查相位、泛音及残余。低音衰减、演奏极弱、分轨串音都可能影响结果，不能设一个音量阈值自动删音。
- 在单一 take 放 `reviewedKeys`。每条有 bar、beat、m、sec、decision、reason。beat 从零开始，sec 只取该录音对应起音组的时间。keep 表示有依据保留，omit 表示练习版不另击，open 保留原谱并继续标疑。原始缺口 `missing` 不改，`pending` 单列尚未解决的项目。整组删除、录音时间漂移超过 30 毫秒或结果与上次证据冲突时中止，不绕过复核直接发布。
- `--frames` 需要本曲已标定的 handVideo（视频路径、帧率、裁剪框、可选校验值及分手复核表）和 hands（各键 bar、beat、m、h、finger、sourceTime）。脚本以参考视频每组最早亮键为基准，取前 3 帧、后 3 和 10 帧到本机 hand-review。按 index.json 的页码和行号对照。第 10 节有一帧先后差，保留每键的原始时间。快速片段取帧窗口重叠时逐组另取。视频换源须重新标定。
- 换乐句先核手的分工，再核建议指号。参考手型只能说明这种弹法可行，不能证明其他录音里的演奏者使用同一指法。已有 Git 记录时，`node takeaudit.cjs` 不需要录音，可核对萨蒂两版谱、时轴、49 处分手及 9 个复核位置。

## 已验证例子 · 萨蒂

```powershell
python -B -X utf8 skills/fretglass/scripts/run.py take satie --check --clips --frames
node takehear.cjs
```

`recipes/satie.json` 一谱两版。保留本机 `.local-work/satie/source.m4a`、`.local-work/satie-ref/score.mp4` 与 `.local-work/satie-alt/mac.mp3`。缺原素材看 sources.md，缺谱用 satie_public.py，缺分手表用 satie_reference.py。参考键灯 455 键、188 组起音、展开后 78 小节。第 39 节是 D，第 78 节是 Dm。Olga 第 19 节第 2 拍的 E3/G3 不套到 Kevin。第 68 节 D3 仍需核。清亮版第 24、34、63、64 小节第二拍各少一次独立按键，保留 451 键。两版均为 188 组。第 37、76 小节的第二、三拍分别由左手接 A3 和 B3。重听浏览器输出用 .local-work/satie/monitor 下的七个 WebM 文件。两份演奏各自定位，换演奏时保留小节、拍内比例和循环。每次交接只报命令、覆盖范围、疑点、下一条动作。
