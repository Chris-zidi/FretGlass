---
name: fretglass
description: 给音频、视频、谱子扒谱，生成 FretGlass 钢琴双手和动态吉他指板、分轨合奏、乐理与节奏教学，排查琴谱音画同步时使用。
---

复核其他人的钢琴谱先看 references/inherited-piano.md。用 scripts/run.py inherit --clips 出逐曲清单，再 node inheritlive.cjs 验证实际网页，按范围改练习层。

钢琴第一原则见 references/simple-piano.md。低音先查重新起音，内声先查是否必弹。禁止用和弦补音、整组多数放行或为了简化一律删八度。先做一小句最简分手，再读 references/playable-piano.md。先保证人能连续弹，保留原声与候选，另算双手练习分配。按最难落点、跨手和首播音色复测。

**和弦区、和弦内音与连接/解决标注的终极目的先读 references/harmony-teaching.md**（用户 Chris 亲定，换任何 AI 接手都要先读）：谱面不盖色、不打印力度/渐强记号；四格卡片独立放大，上层首调数字、下层音名（不写八度数字），只列本小节谱面真实出现且去重的内音；连接只写「值得写」的乐理事件（5→1 属→主、导音 7→1、七音 4→3、阻碍、变格、3→6、挂留解决、借用→主、同根换色），级数在前、给关键音级数+音名与情绪解释，禁写「保持/半音升降」机械描述。改后必须 `node build.cjs` 再跑 `node chordrailcheck.cjs`。

交接或起草指令时打开 references/prompts.md，复制通用段和对应专项即可。只有 Git 仓库时用 node takeaudit.cjs 验萨蒂静态谱，不能据此声称试听过。新曲、换录音先读 references/from-zero.md，按输入选一条路径。已有工程先看 HANDOFF.md 第一屏和 node handoff.cjs。不要扫整库或把长谱面放进对话。
- 双谱表 MusicXML 或双轨 MIDI 加演奏优先用 `python -B -X utf8 skills/fretglass/scripts/run.py take 曲目ID --score "谱.mxl" --audio "演奏.wav" --clips`。ID 用小写英文开头。先看 take-review.json 和 texture.json，听 0.65 倍速疑点与首尾，复核分手，编辑本地 recipe.json。
- `take 曲目ID --publish` 只生成本机网页，`take 曲目ID --check` 重算并验收。现成示例 `take satie --check --clips --frames`。视频分手按小节、拍和 MIDI 对照，查看每组落键前后画面，不能根据高低谱表改手。复核低音先排前一拍低八度的倍频，再比较相同音型。保留原始 missing 与 pending。运行 `node takehear.cjs` 后复听实际输出。每个演奏独立计时，指法、分手、踏板和额外音分别标证据。自动通过不等于逐音听证。

先查同版谱与已有任务，按曲名、作曲者、剧名多语言检索参考谱，读 references/sources.md。核对谱面而非只看页面调名。把新增有用网站和实际验证范围写回项目及本机同名索引。不要把用户录音上传到搜索站。
项目 D:\项目库\1. Tool\FretGlass。在该目录运行以下固定命令，其他目录用本技能 scripts/run.py 绝对路径。
- python -X utf8 skills/fretglass/scripts/run.py inspect "音频或视频路径"
- 同命令把 inspect 换为 piano（ByteDance 钢琴 MIDI）、guitar（Demucs 六轨、Basic Pitch、超过 10 秒时 BTC）、ensemble（完整分轨、两次钢琴对照、练习 MIDI 和证据 JSON）、lesson（Whisper small 本地口播时间轴，可加 --lang ja）。可选 --start 秒 --duration 秒，或给可公开访问的 URL。遇到登录限制请用户给本地文件，不读取 cookies。
- 无需重复转写。按文件路径、时间、大小、片段和语言缓存到 .local-work/jobs。只回传摘要与冲突窗口，避免贴大 JSON、音频和打包 JS。混录新曲优先运行 ensemble 后核对生成目录，切勿覆盖内置曲。直接导入 Practice.mid 或 Piano.mid 可预览。自动命令不负责逐曲的人工校谱与教学编排。
- 教学视频按讲解、示范、合奏分段，确认和弦板、实拍手势和左右手节奏，先低音与柱式再八度、切分、合手。read_keys.py 与 first_chart.py 只校准 BV1LL4y1T7xn。其他视频必须重新标定。音频无画面时不得称手势来自真人捕捉。
- 音频起音和松键决定手与谱。区分踏板余音。原调首调和级数、完整等宽小节、慢放、循环、分手采样。自然拱手、贴键、同和弦保持、跨距移腕、检查指尖和关节，吉他还要校弦品和推弦。快段以分轨逐音复核。把不确定和编配建议单独标注。
- python -X utf8 skills/fretglass/scripts/run.py build 或 check 或 wave。先确保 node server.cjs 在 127.0.0.1:48631 在线。另跑 node bandcheck.cjs 验证 Lilac 本地音轨与刷新。检查 reachcheck 的 miss、near、cross 和波形异常，不能只看退出码。手势是建议，合成音同步不证明原曲音高准确。

## 按输入选择最短路径
- 现成 MIDI / MusicXML / GP 先导入。纯钢琴用 piano，独奏电吉他用 guitar，配乐或不确定乐器用 ensemble，教学视频先 lesson 加关键帧再针对示范段用 --start 与 --duration。只有相关差异才人工复听。详细步骤看 references/workflows.md。
- 有参考谱运行 compare 配置.json，铺底分析用 layers 分轨目录。真实入口验证用 stagecheck。优先复用已有输出，尽量只读摘要与冲突小节。没有必要对每帧调用对话模型。

## 电吉他跟练

- 弹唱转局部和弦，先看 references/guitar-board.md 的「整扫到双音」。默认整扫，再看完整半透明手型中拨哪几弦，最后看原版 TAB。`python -B -X utf8 skills/fretglass/scripts/run.py grips 新曲.config.json` 预检，无参数验证鲁夫特实页。原谱、建议按法、钢弦示范分开。
- 手型外音先读 references/guitar-board.md 的「手型外音」。在鲁夫特旧版用 `python -B -X utf8 skills/fretglass/scripts/run.py outside` 复核音频、试听表和网页。听清音高不等于能确定弦品。多音按同一拨整体解，分开比较从和弦回位和实际下一拨，空弦松指，跨度大就移把。
- 先读 references/guitar-board.md。只显示固定指板和连续 TAB，不再生成模拟吉他手。琴头左、琴身右、1 弦在上，按音频时间平滑切换逐弦轮廓，准时亮起弦品。下一音用虚线圈。
- 最短路径为 board 谱子路径。音视频先 guitar 文件 --brief，再 board 生成的 Practice.mid。若同任务有 BTC 识别，会另存携带和弦标记的 Guitar.mid。保留原 MIDI，GP 弦品优先于 MIDI 建议。不要移植其他曲目的调、时间锚或推弦。
- board 不传谱时验证 Red Swan。改动前端后用 build，再 board、stagecheck --brief，改动时钟或音频另跑 wave。详细日志保留在 .local-work/checks。默认只读摘要和差异。

## 钢琴练习难点
每首钢琴曲先读 references/piano-practice.md。左右手首调简谱同时发声同列，高音在上，低音在下。固定音用字母。用户偏爱《Small Happiness》的对齐，质量优先用 dual 文件路径生成 practice.json，preflight 分手JSON路径输出难点摘要，golden 校验用户认可版本。网页自动预警，重点是双手分工转移、同手旋律与伴奏分层、交替和八度。输出候选并安排三小节练习，不以起音密度断言旋律。

## 无谱录音直出钢琴谱（audiotake）

只有钢琴独奏录音、没有可用双谱表谱时走这条：双模型 → 解拍点网格 → `takes/<ID>.json` → 透明琴房页面（原声双手、C 调、16 条分手音轨、练习下拉）。先读 references/audio-led-piano.md，按第 0–9 节逐步做，照抄 hanamizuki_score.py 改常量，通用逻辑都在根目录 audiotake.py。已跑通 huohua（三连音 12 格、B 大调、187 小节）和 hanamizuki（十六分 16 格、E 大调、87 小节）。每首必须自己跑 `run.py dual`、`--beats`、`--probe` 解出 ticks/phase/fifths/tonic/小节数，禁止复用旧曲常数；网格正确性看段落起点是否落在 4 的整数倍小节，不只看残差。`--evidence` 的每个音与调外音都要进 review；`--media` 之后 `node build.cjs`，再 `node livecheck.cjs <ID>`、`node cursorcheck.cjs <ID>`、`node handoff.cjs --test` 全绿才算接入。拍点灯由 classical.js 按 pulse 长度/4 分组（12→3、16→4、8→2），其他格数要先改它。

### 录音版五线谱与多乐器合奏复核

- 先运行 `node handoff.cjs`。录音曲目的谱面指针与踏板按小节或分屏段内的真实秒数走，谱符避让只移动字形。回归用 `node cursorcheck.cjs`，单曲可追加 moonlight、chopin、bach、genshin、date 或 luft。保留实际变拍，不把每个起音排成等距。
- 复用当前转谱结果时，先看项目 LUFT-HANDOFF.md。可直接执行 `..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe -B poet_review.py --check-only --chart`，只看缓存差异。优先回看同版键灯和音轨，不用模型配对数替代准确率。
- 钢琴、节奏吉他、鼓组混合时，先用同一份录音和同一时间原点分轨，再用 `.\.local-work\audio\Scripts\python.exe -B ensemble_models.py 任务目录名` 分析含 mix、piano、guitar、drums 同名 WAV 的任务。新曲须自定拍点、和声、乐器及转调，禁止套用旧版海港的 93、6/8 和和弦表。旧版海港专用 `node luftcheck.cjs`。
