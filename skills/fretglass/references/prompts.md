# 给其他 AI 的 FretGlass 接手提示词

查其他 AI 的存量谱先复制 [逐曲复核](inherited-piano.md) 的第一段。批次检查、每首歌的复听例子和防误判方法都在同一页。

钢琴先复制[易学与不加音](simple-piano.md)里的提示词，再复制[可弹分手与声音验收](playable-piano.md)开头的提示，另一位 AI 可以直接按表查错。

新会话先复制「通用接手」，再选一段任务，附上本次素材或曲目 ID。命令中的曲名、文件名和选段都是示例。详细步骤见[从零到验收](from-zero.md)。

## 通用接手

```text
请接手 FretGlass，在仓库根目录操作。先看 HANDOFF.md 第一屏、skills/fretglass/references/from-zero.md 和当前改动。在同一个 PowerShell 窗口执行
$env:FRETGLASS_ROOT = (Get-Location).Path
$fg = 'skills/fretglass/scripts/run.py'
node handoff.cjs
先查 recipes、takes、本地缓存和 sources.md，按曲名、作者及中日英别名找同版谱。用开头低音、第一句、反复和结尾核对版本。每份录音独立对齐，换视频重新标定键位、颜色和帧率。
若只有 GitHub 仓库，先运行 node takeaudit.cjs，看到 Satie scores OK 仅表示静态谱与复核记录一致。再查 .local-work、音频环境、模型及原素材是否齐全。缺什么就列明影响，继续能做的静态核对。没听过、没看过、没跑过的项目写“未验证”。素材只在本机处理，禁止上传用户音视频、缓存、日志、模型或含录音的 player.js。
```

## 中断后续做

```text
从上次中断处继续。用 git status --short 和 git log -1 --oneline 对照 HANDOFF.md、PROGRESS.md，保留未提交改动。找到最后通过的步骤和第一个未解决的小节，查看该任务 practice.log 末尾及疑点前后各一小节。已有 take 草稿只按原 ID 续跑，例如 python -B -X utf8 $fg take new-piece --clips。先复现问题，再修正并复测，不重跑无关曲目。完成一个可验证步骤就更新接手记录。
```

## 钢琴双谱表加实录

```text
请把这份双谱表 MusicXML 或双轨 MIDI 对到我的演奏。检查弱起、变拍和反复，给本次演奏取未用过的 ID。先运行
python -B -X utf8 $fg take new-piece --score "双手.mxl" --audio "演奏.wav" --clips
看到 Draft ready 后读 take-review.json、texture.json 和 review-clips/index.txt。复听首中尾、换段和所有疑点，区分重新落键、踏板余音与低音倍频。在本曲 recipe.json 修订和声与练法，别手改会被重建的 practice.json。按低音、和弦、节奏、合手安排练习，换手前一小节提醒，做三小节循环。校完再本地发布和验收。
```

## 只有钢琴录音

```text
确认找不到同版谱后，用 python -B -X utf8 $fg dual "钢琴.wav" --brief 转录，再用 python -B -X utf8 $fg preflight "生成的 practice.json 路径" 查难点。先校第一乐句的强拍、低音和最高声部，再展开全曲。复听两次识别不一致的音，检查同手分层、交替和八度。分别交付听到的音、推测分手和建议指法。不要拿生成的 MIDI 当独立参考谱。
```

## 旧谱纠错和视频分手

```text
请复核这首曲子的指定小节。先确认当前演奏者和源文件，读本版 take-review.json 的 pending、missing 和 extraCandidates。用 --clips 生成 0.65 倍试听，逐音听前一拍、当前拍和下一拍。对照 levels.json 及同版相似乐句。低八度的泛音可能和疑点同频，不能只凭一个峰或模型漏报删音。
如果有指法视频，先核画面、帧率和亮键。用本曲小节、拍、MIDI 把键灯与谱表对上，已标定的任务可加 --frames。每组看起音前、刚落键和持续时刻，独立判断哪只手接音，遮挡处不猜指号。纠错只写本次 take 的 reviewedKeys，保留原谱和未决项。重建分手，实际试听后再交接。萨蒂运行 node takehear.cjs，复听 .local-work/satie/monitor 的录音。
```

## 旧谱疑似半速，另有分手视频

```text
请先保留旧谱，分别在原速录音、旧谱和左右手视频找同一乐句的首音、重拍及收尾，列出小节、拍和各自秒数。再查中段与尾段。先排除播放器慢放、片头空白、漏反复和拍值误读。只有多段间隔稳定相差两倍才按比例修正副本，局部速度变化分段对齐。不要直接把全曲速度翻倍。
逐帧查看有争议的落键前后，按小节、拍和音高对应分手。分手示范各自计时，不能直接搬秒数。分开记录谱表归属、实际哪只手弹、能否看清手指。遮挡处留待核。用原速和半速回放同一段，核对谱、声音与手是否同步。
```

## 从弹唱整扫学到局部拨弦

```text
请按鲁夫特旧版的方式教我这一首吉他伴奏。我习惯先按整个和弦。看 references/guitar-board.md 的「整扫到双音」，先从同版缓存、和弦与原谱入手，标清调弦、变调夹和原谱品位。先给整首熟悉的完整手型和最简单的扫弦拍点，再在半透明手型上只亮三根弦、双音，按原谱音高和时值标实弹估计，最后保留原版 TAB。每次换和弦预告下一手型，只有同指同弦同品且横按覆盖不变才说留住。底形外音、简化和休止补配分别说明。不要把采样或建议弦品说成原录音实拍。用 python -B -X utf8 skills/fretglass/scripts/run.py grips 新曲.config.json 做预检，接入后仿照 gripcheck.cjs 逐组对齐，验证音轨、倍速、循环和触屏。更新交接文档。
```

## 临时伸指与回位

```text
请对照这首歌的吉他分轨，按 references/guitar-board.md「手型外音」的方法慢放复核。按每次拨弦分组，同组每个音单独听，核对基音、倍频、钢琴重叠和前一拨余响。没有充分证据不改原谱。用三幅小图分别展示按住哪几个指头、松哪个指头去够哪根弦、接着是否要回原位。区分从和弦单练与前后连弹。连续同型不来回折腾，空弦松手，横按保留，跨度过大移把。保留分轨慢练、单音采样和逐音表格。用自己这首曲子的音轨、调弦、指法和节拍，不能照搬示例数据。鲁夫特旧版的复现命令是 python -B -X utf8 skills/fretglass/scripts/run.py outside。更新接手文档并实测。
```

## 电吉他独奏

```text
先读 skills/fretglass/references/guitar-board.md。有谱用 python -B -X utf8 $fg board "独奏.gp5"。只有音视频就先跑 python -B -X utf8 $fg guitar "独奏.mp4" --brief，再用 board 打开同一任务的 Practice.mid。按原声慢听滑弦、推弦顶点和回落，核对弦品与换把。无画面或原谱支持的弦品标为建议。用固定指板和连续 TAB，琴头在左、1 弦在上，不加模拟手。
```

## 多乐器合奏

```text
用 python -B -X utf8 $fg ensemble "合奏.wav" --brief 分轨，再跑 python -B -X utf8 $fg layers "本次分轨目录"。所有声部沿用同一录音起点。选一段有鼓点和换和弦的乐句，逐轨独听再合听，用低音和鼓点核强拍，对照混音与分离钢琴。分别写明原录音能听出的内容、分轨推测、可选编配，保留相互冲突的证据。
```

## 有口播的教学视频

```text
先跑 python -B -X utf8 $fg lesson "课程.mp4" --brief。结合 speech.txt 和画面标出讲解、常速示范、分手慢练、合奏的起止秒。只转目标示范，例如 python -B -X utf8 $fg dual "课程.mp4" --start 42 --duration 16 --brief。按实际片段替换秒数，记录截取起点。核对老师说的和弦、画面落键与实听节奏，排除口播报数。每段给一句能跟着做的练法。
```

## 验收与交接

```text
新校完的 take 先运行 python -B -X utf8 $fg take new-piece --publish，再单独运行 python -B -X utf8 $fg take new-piece --check。复查已发布版本直接用 --check，发现不同先比对，别覆盖。萨蒂双版本专用示例为
python -B -X utf8 $fg take satie --check --clips --frames
只在本机素材齐全且该版本支持 --frames 时使用，其他曲目独立校准。
在 http://127.0.0.1:48631/ 打开目标曲并刷新，实测播放、首中尾跳转、慢放、循环、分手或分轨、切歌。改过公共播放器再跑 node handoff.cjs --test 和 python -B -X utf8 $fg golden --brief，保留原基准。自动检查通过和逐音听证分开报告，匹配率不能当准确率。
更新 HANDOFF.md 第一屏和 PROGRESS.md，界面变动同步 DESIGN-SYSTEM.md，新来源补到 sources.md。交付实际入口、分支与提交、实测范围、疑点所在版本/小节/秒数、下一条可复制命令及成功信号。只提交脱敏后的项目文件。
```
