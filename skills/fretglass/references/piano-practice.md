# 钢琴难点预检和基准流程

1. 用户认可的样本是 Small Happiness · 情书，来源 BV1VY4y1a7TM。遇到 Sweet Room、Sweet Happiness 等口述称呼先核实素材，不自动认作同一作品。代码标签 fretglass-small-v1，19 项本地快照 .local-work/baselines/small-v1。不得覆盖。golden 在隔离目录复算并验证已保存播放器、当前谱、指法与松键。要恢复时从基准目录复制所需文件到新工作目录核对，禁止覆盖其他曲目或直接回退整仓库。
2. 新独奏优先 dual，快速初筛可用 piano。默认 device cuda，CPU 可用 FRETGLASS_DEVICE=cpu。ByteDance 主转写保留力度和踏板，Transkun 对同音高起音差小于 55 ms 的音互证。未获支持且短于 100 ms 或力度低于 32 的音暂时过滤，快装饰音必须复听；按首音后 62 ms 内成组，采用中位起点。以跨度、五指容量、音区分手。touch 截短到实按与同手下一次起音前，e 保留原余音；浏览器 up 另考虑换指。MIDI 演奏时间与 MusicXML 阅读量化分离。4/4、112 仅为阅读稿估计，其他拍号需重标。独立模型重跑不保证与缓存逐字节一致。
3. preflight 读取双手练习 JSON，或在琴房导入可分手的 MIDI、MusicXML。分轨信息优先，按音高分手必须标注低置信度。每小节按左右手分别统计独立起音，38 ms 内视为一组。前一小节左手至少 3 次、本小节至多 2 次，右手至少 5 次且单音至少 4 次，标为分工转移候选。反复回同音、分解三和弦候选、八度、双手交替分开标。不能凭音符密度断言哪条是旋律。三连音、琶音装饰、多声部与弱起须另核。第 17 小节当前没有新起音，不能直接推断为休止。
4. Small Happiness 第 7、25、46、62、94 小节为右手接连续音候选。25 左手 C4 仅一次，右手 G♭4 往返。27 左手单音与右手双音交替。不要将这些小节号或调性写成其他曲目的固定规则。
5. 教学依据：Indiana University Press Class Piano https://publish.iupress.indiana.edu/read/class-piano/section/25298149-0338-43bd-8ee6-97e784ec512d （分解和弦与声部）；Graham Fitch https://practisingthepiano.com/voicing-in-beethovens-moonlight-sonata/ （同手旋律和伴奏先分后合）；Nathaniel School of Music https://www.youtube.com/watch?v=jls4R6-5H_I （固定低音上变化右手节奏）。上述算法阈值为工程启发式，不是教材规定。

## 复用提示词
- 预检：按小节输出双手起音次数、同步与交替、重复支点音、跨度、可能的旋律线和不确定点。只列角色转换和代表段，先查前后各一小节，排除分手错误、踏板和和弦齐奏误判。
- 教学：对每个难点写一条提前一小节能看懂的动作提示，再写两步练法和一个听觉验收标准。先去掉重复音哼旋律，再轻补伴奏；旋律归属存疑时给两种弹法供试听。禁止把最高音一律认作旋律。
- 校验：比较原调与移调、单双手、起落键、实际循环入口和选段，记录新旧差异。运行 golden 和 node coachcheck.cjs，不因一首曲子听感好就把参数当作所有曲子的真值。


### 本地原声分离
复用已对齐的谱，按手和音区各跑一次，再构建。按音区依据附近音高聚类，手别来自谱，二者都用泛音软掩码，踏板和重音可能串音。仅本地保留音频。
```powershell
foreach ($mode in @('hands','pitch')) {
  $opts = @()
  if ($mode -eq 'pitch') { $opts = @('--pitch') }
  .local-work/audio/Scripts/python.exe -X utf8 split_hands.py .local-work/small.m4a small.json .local-work/hands/small 2 @opts
  .local-work/audio/Scripts/python.exe -X utf8 split_hands.py (Get-Item '.local-work/jobs/4eff*/.local-work/*Piano*.wav').FullName .local-work/lilac/analysis.json .local-work/hands/lilac 3 @opts
}
node build.cjs
node handaudio.cjs
```

强分离另跑上述两条 split_hands.py 命令，在 @opts 之前加 --clean，同时保留自然版。构建后运行 node handaudio.cjs --clean 和 node blendcheck.cjs。强分离抑制共享泛音和混响，不能保证无串音。
