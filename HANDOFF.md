## 2027-01-02 12:56 · 和弦内音、连接/解决标注与单和弦循环

`wip/red-swan-movable-do`，上一提交 `6702b5c`。本次仅改网页播放器源码与 `chordrailcheck.cjs`，未改任何谱面、录音、练习层或基准。

- **和弦循环**。点 `#chordRail` 任一和弦卡（或 `#loopChord` 工具栏按钮）把循环区设为该和弦覆盖的小节，`A/B` 取和弦起止时间并立即从 `A` 播放；同段再点取消，拖选多小节仍可用。`#rangeText` 显示「循环 第 X 小节 · 和弦名」。`takes.js` 切版本时保留并映射 `chordLoop`，`tonality.js` 切调时清空。
- **和弦内音可视化**。`harmony.js` 新增 `chordIntervals/spellPc/chordToneInfo`（按和弦根音字母拼写，如 G♯ 和弦写 B♯）与 `chordTypeName/Short`；`piano.js` 为每个和弦跨度挂 `pcs/toneNames/toneMidis/outsideMidis`，`#chordTones` 显示「当前和弦内音 ｜ 其它音（外音）」，五线谱 `.fixedPitch/.movableDegree` 为内音加 `.chordTone` 金色底（`toneMark/degreeTone`），3D 琴键同步染金 `0xffc857`（仅双手、非隐藏键色、非学习模式，避免破坏 `colorcheck` 的分手/隐藏断言）。
- **连接与解决**。`chordConnection(prev,cur)` 用最小半音代价声部连接给出 `moves`、共同音与 `badge`（七音解决、属→主解决、倾向解决、借用→主、同根换色、保持），`chordrail.js` 的 `em.link` 与 `#chordLink` 显示「连接 prev → cur · 徽章 · 类型变化 · 关键连接音」。实测：`D♯m7→G♯`「七音解决 · 小七 → 大三 · 七音 C♯→B♯（下行半音）」；`F7→B♭`「属→主解决 · 属七 → 大三 · 导音 A→B♭（上行半音）· 七音 E♭→D（下行半音）」；`G♯7→G♯m`「同根换色」；`B♭→E♭`「倾向解决」；`B♭m→B♭`「同根换色」。
- **验收**。`node build.cjs` 后 `player.portable.js` 含 `toneMark/linkBadge/loopChord/toneMidis`；`node chordrailcheck.cjs` 11 组 OK（新增起始和弦类型、`aria-pressed=true`、`连接 D♯m7 → G♯`、`七音解决`、`小七 → 大三`、`七音 C♯→B♯（下行半音）`、`.linkBadge.resolve`、`.linkMove.role-seventh`、`连接 G♯ → G♯7` 断言）；`node chordrailcheck.cjs --deep` 35 行 OK；`node handoff.cjs --test` **22/22**（日志 `.local-work/handoff-final.log`）。1440 宽卡片高 124、1024 宽无溢出；≤900 宽卡片隐藏 `em.link`，连接详情仍在下方 `#chordLink`。
- **未验**。实体 iPad 触控与真机延迟未复测；换任何 `harmony/piano/chordrail/main/motion/score/takes/tonality` 后必须重跑 `node build.cjs` 再跑 `chordrailcheck`。

## 2027-01-02 10:55 · 本机练习琴力度与四首简编验收

`D:\项目库\1. Tool\FretGlass` · `wip/red-swan-movable-do` · 初始 `05875ee` 干净，新增本地 `961befc`（钢琴续播、力度实播、四曲断言）、`afe1866`（测试 WLAN）。无推送和发布。先读 AGENTS.md、[接力提示](skills/fretglass/references/prompts.md)、[分手原则](skills/fretglass/references/simple-piano.md)、[实播对照](skills/fretglass/references/playable-piano.md)。入口 http://127.0.0.1:48631/?song=departures 。已有服务时直接用。本机服务读取本目录 player.portable.js，改播放器源码后才需 node build.cjs。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
git status -sb
git log -3 --oneline
node handoff.cjs
node simplecheck.cjs
.\.local-work\audio\Scripts\python.exe -B -X utf8 departures_score.py --check
.\.local-work\audio\Scripts\python.exe -B -X utf8 phrase_levels.py --check
node expressionhear.cjs
```

- **本次结果**。实测改前 21/21，改后从头重跑 22/22 通过，含 27/27 首 livecheck、WLAN 及双音源实播。正常应见页面与磁盘一致、726 个文件、四首五处修复及三个相邻对照、Departures 73 小节 1,966 候选、34 条乐句曲线、两套 E4 的五档 RMS 逐级上升。遇到错误先查 .local-work/handoff-checks.json 的 current、48631 对应 server.cjs 和实际包。完整复测用 `node handoff.cjs --test`。仅查历史不算本次实测。
- **本机试听**。本轮额外将五对单项按时间编成合辑，保持原电平，仅在人工切口做 8 ms 淡出。用资源管理器打开 `.local-work\piano-listen-dwyaN5\Departures-AB.wav`，49 秒内每对先原声再谱音。0、8、20、30、39 秒依次是 15 小节、同段 0.65 倍、开头、57、73 小节。十段均实测有声。旁边有试听顺序.txt 和 11 份单项对照。丢失时 `node expressionhear.cjs --clips` 另存单项到新目录。上一轮和本轮日志分开，本轮位于 .local-work/verify-05875ee-1037，查 base.log、full.log、audition2.log、master-local.log。原检查记录和构建前副本在其中 before-build。
- **已核范围**。BV1WU4y1v7iN 弹唱伴奏。第 15 小节 52.642 s 左 D2，右 D3/G3/A3/D4，54.035 s 无重击，54.305 s 再按。C 调循环 52.642–56.001 s，原调与 C 调分手和双手录音均有输出。sampler.js 备用琴拖动续音改为取循环相位并延用衰减。expressionhear.cjs 在实际末端采集双声道，分开核对录音、合成、导入 MIDI 和两套琴。四首候选和既有简编未改。
- **下一项**。先用平常的耳机核对上述五段的上声部、低音和余音，再看 Huohua 156、Kiroro 39 的切换响度。未做实体 iPad、硬件 MIDI、听音设备主观签收或整曲逐音听辨。74 条 Departures REVIEW 中可先听第 21 小节 73.865 s 的左手移腕。不要用混音电平或模型票数批量改键。禁止再跑旧塑形脚本、刷新 Small Happiness 基准、上传本机音频或覆盖历史证据。

## 2027-01-02 03:40 · 逐音复听修复 4 首（前任）：假音省略 + 左右手分层

按 [逐曲复核](skills/fretglass/references/inherited-piano.md) 与 [不加音原则](skills/fretglass/references/simple-piano.md)，听完 4 个最高风险点并落成 `practice` 钉法（原候选 notes 一字不动；diff 确认 4 个 take 仅 `practice` 字段变化）。实测用 `.local-work/probe_band.py`（原声窄带谱峰，相对 dB）与 `run.py evidence <id> <bar> --clips`。

- **机制补齐（整组省略）**：简单钢琴原则写「空列表代表没有新起音」，但 `audiotake`/`pinned()` 原只支持「组内减键」，单音幽灵音无法整组不弹。现 `practice` 允许 `left=[] right=[]` → pin 自动带 `omit:True`；`piano_layout.pinned()` 见 `omit` 标记返回空 pair（练习层整组省略，候选音保留）。`simplecheck.cjs` 新增 1 个 omit 通过用例（原 6 个非法编辑仍全部拒绝）。
- **`departures` 第 15 小节 52.642s**：D1(26) 仅主模型、−72.8 dB（比 D2 弱 ~30 dB），实测 36.7Hz 始终 −34~−39 dB 背景级无起音 → 左手只落 D2(38)，右手 D3/G3/A3/D4(50/55/57/62) 保留。**54.035s D2(38)**：73.4Hz 从 −22 一路衰减（54.035 处 −29.5 低于前窗 −28.5），判为余音 → 整组 omit。REVIEW 文案同步。
- **`yukinohana` 第 75 小节 258.807s（反例）**：D♯1(27) 双模型都报但 −65.8 dB（D♯2 −29.2）；实测 38.9Hz 全程 −33~−40 dB 无起音，77.8Hz 从 −35 跃到 −5 dB → 左手只落 D♯2(39)，右手 D♯4/G4/A♯4/D♯5(63/67/70/75) 保留，练习层省略 D♯1（omitted +1）。
- **`kiroro-mirai-he` 第 39 小节 122.977s（九键分层）**：9 键 = 下层 F3 G♯3 A♯3 C♯4 + 上层 F4 G♯4 A♯4 C♯5 + F5；dB：A♯4 双模型 −27.1 最清楚、F4 −38.8 双模型、C♯5 −40.1；下层全弱（F3 −46.1 / A♯3 −52.4 / 仅主模型）。按复核建议**只留上层一层 B♭m 三音**：右手 F4 A♯4 C♯5(65/70/73)，省下层八度复制、F5 重复与弱七音 G♯4，左手让出（前一拍 122.587 已落 A♯2）→ 9→3 音。
- **`huohua` 第 156 小节 302.917s（七键齐落）**：E2 −49.2 / G♯2 −44.2 / B2 −38.5 / E3 **−61.0** / G♯3 −38.7 / B3 −46.9 / E4 −43.7（全为双模型但 E3 极弱）。按复核建议留 **E2+G♯2 与上方 E4** 三键骨架：左手 [40,44]，右手 [64]，省内声 B2/E3/G♯3/B3 → 7→3 音。
- **验收**：四首重建（`--check` 全过）；`classical_stems.py` 四首单手音轨已刷新；`node build.cjs`；`node simplecheck.cjs` 过（omit 用例）；`node livecheck.cjs` 27/27；`node handoff.cjs --test` **21/21**；`quality.cjs` 全库 22 首 **ERROR 0**，四项口径 REVIEW 740 → **732**（jump 128→126、octave 603→597、empty 8、tail 1；dense 231 另计）。注：`hanamizuki-ac` 的 livecheck 期间偶发一次页面加载超时，单独复跑即过，与本次改动无关。

## 2027-01-02 03:00 · 前任验收：力度系统波已提交（a6fae11）

`node expressioncheck.cjs` 静态（22 谱 × 34 条录音能量曲线 × 127 级映射单调）+ 实时（departures/kiroro-mirai-he/blue-hour/yuna-truth/moonlight/first 力度分布 28–115、C 调与回原调不变；MIDI 导入保留 33/75/92/106/124）全过；`node build.cjs` 重打包并提交 `player.portable.js`（grep 确认 sourceVel/writtenVelocity/__fretDynamics 入产物）；`node handoff.cjs --test` **21/21**（含第 21 项 expressioncheck）。未提交改动已清除，工作区干净。

## 2027-01-02 01:55 · 核音阶段已验收

先看 [逐曲复核](skills/fretglass/references/inherited-piano.md) 与 [通用提示词](skills/fretglass/references/prompts.md)。上文档所述媒体均已生成。实测 20/20 网页回归，20 份钢琴谱 11,989 组实际触键无重复指、交叉、跨度或缺键，Lilac 三声部另核。八个空小节均听过。范围仅筛查加代表段慢听，不代表整曲音准。First Love 的 26 处静态时长跨度已与真实释放对照。禁止基于风险分数批量删音。

新方向为 Departures 力度复现与共用练习钢琴力度，尚未交付。发现旧 Departures 单独临时脚本塑形未接入 --check，另外两份同分和弦需冻结历史显示。

## 2027-01-02 01:49 · 其他 AI 的钢琴录音批次

根目录 D:\项目库\1. Tool\FretGlass，wip/red-swan-movable-do，基线 2f72ad7。先 node handoff.cjs，读 [不加音](skills/fretglass/references/simple-piano.md) 与 [接力提示](skills/fretglass/references/prompts.md)。只复核交接批次。python -B -X utf8 skills/fretglass/scripts/run.py inherit --clips 后 node inheritlive.cjs。先看 .local-work/practice-audit/summary.json 与 contacts.json。19 份接力钢琴谱 + First Love + Lilac 三声部。原曲、候选、简编不可混写，不改 Kaiyu、Satie 或其他自制谱。

已实听每份一个风险位置和 8 个空小节。First Love 原始 1222 不改，first_practice.cjs 第 39 小节换手，第 72 小节省去最低重复 C♯1，练习 1221 个音。node firstcheck.cjs 实测网页 577 组。单手媒体运行 classical_stems.py first。待验其余网页接触点和最终回归。此前 20/20 是 First Love 调整前的基线。

## 2027-01-02 · Blue Hour 与低音核验

D:\项目库\1. Tool\FretGlass，wip/red-swan-movable-do，基线 2f72ad7。[先读不加音原则](skills/fretglass/references/simple-piano.md)。先 node handoff.cjs，再 node quality.cjs blue-hour。入口 http://127.0.0.1:48631/?song=blue-hour 。第 3 小节 9.909/10.487 与第 9 小节重复句应只有右手 B3 E4 G4。候选 1015 条，55 处落点有练习选择，练习共 911 键，另有 6 处原候选待核。禁止把质量检查 0 当成准确率。

正在更新 8 首分手音轨并补证据命令。上次工作完成时额外七首分手尚未确认同步。此前审计只报单手四键恰好八度，现改为四键及以上均复核，统计口径改变。

## 2027-01-01 21:50 · 全库 quality.cjs 复核 + 7 首 practice 移腕修复（前任 AI）

用高级 AI 这轮新增的 `quality.cjs`（静态可弹性审计）重审全部 22 首 take：**ERROR 全 0**；REVIEW 合计 761 → 740（jump 149→128，octave 603 不变，empty 8，tail 1）。修复方式：给动画谱加 `practice` 钉死分组（只改教学编配的双手分配，不动录音候选音；遵循「音区合理性」约束，参考基线每手 5%~95% 分位 ±3 半音，不允许为消指标把高音塞左手/低音塞右手）。

- 修复 7 首（quality.cjs REVIEW 数 →；全部 ERROR 0）：
  - `huohua`：75→67（jump 36→28，severe 9→5），8 组 pin；`huohua_score.py` 自定义 build 支持 PRACTICE 与 audiotake 同格式校验。
  - `yuna-truth`：58→55（jump 25→22，severe 7→5），3 组 pin。
  - `manman-xihuan-ni`：31→27（jump 18→13，severe 3→2），4 组 pin。
  - `sloboogie`：36→33（jump 17→15，severe 2→1），2 组 pin。
  - `eyes-nose-lips`：17→16（jump 9→8），1 组 pin。
  - `maidens-longing`：4→3（jump 3→2，severe 2→1），1 组 pin。
  - `littleroot`：6→5（jump 3→2），1 组 pin。
- 14 首无改善或无 severe 的未动（kokorozuki/hanamizuki/jinfeng-yulu/departures/sweet-memories/debussy/kiroro/wo-ba 等，均为 inherent 大跳或参考谱）。
- 重建 7 首 take 时顺带按当前估计器刷新了两处自动和弦：`sloboogie` 第 52 小节 Bm7b5→Gadd9、`littleroot` 第 40 小节 D#add9→Gm7（重建 diff 确认仅 bars 这两处与 practice 变化）。
- 剩余高频 REVIEW 为 `octave`（603，密集八度叠层，教学取舍：先练外声）；`yuna-truth` 63/75/83 三小节的 empty 为满乐队无钢琴起音（已由和弦覆写标注）。
- 验收：`node build.cjs`、`node livecheck.cjs` 27/27、`node handoff.cjs --test` 19/19；7 首 pin 已进 `player.portable.js`（123.764→h:1 验证）。
- 自动修复器与候选脚本在 `.local-work/repair_jumps.cjs`、`.local-work/repair-*.json`（不入库）。

## 2027-01-01 20:36 · Blue Hour 核音中

当前 D:\项目库\1. Tool\FretGlass，wip/red-swan-movable-do。先 node handoff.cjs。Blue Hour 第 3 小节 9.909/10.487 秒和第 9 小节 38.424/39.002 秒，原声强峰及 Transkun 均为 B3 E4 G4。主模型报的 E3 G3 很弱。先按 B2，再让右手接两次和弦。保留 takes 原始候选，下一步固化练习分配和核音命令。赛丽亚另在重制，四谱脚本已验 --check，尚未构建。

## 2027-01-01 晚 · f16863c 接力复核中

根目录 D:\项目库\1. Tool\FretGlass，wip/red-swan-movable-do。读 [可弹性验收](skills/fretglass/references/playable-piano.md)。赛丽亚 BV1ve411174W 原声实听含鼓、贝斯、电吉他。原第 21–22 小节“消散”误把漏检当留白。已执行 `python -B -X utf8 skills/fretglass/scripts/run.py ensemble .local-work/seria-gate-new/performance.m4a --brief`，新分轨 jobs/70f407850cfe7c86dacb，旧双模型 jobs/02275b51357404129b16，禁止覆盖源。正在制作双手练习版、核查德彪西 9/8、Truth、未来へ、Blue Hour 和接力流程。先跑 node handoff.cjs，确认确为此目录。

## 2027-01-01 · 新增三首：未来へ / 月光 / Truth（全部接入，待核数已如实标）

- **kiroro-mirai-he**（?song=kiroro-mirai-he）：BV1KE421u7Bd KTV 纯伴奏（333.159 s），F 大调（直方图 + Chordify F/77 三证），76.0 BPM 16 格 k=4（median 0.031，KTV 鼓点极稳），105 小节 4840 音 35 待核（40.5% Transkun 组级+和弦相容）。Chordify 和弦逐个对上（F-Dm7-B♭-Gm7-C / Am-Dm / B♭m 借用 23、39 / B♭7 属七 47-48）。LESSONS 7 段。
- **debussy-clair-de-lune**（?song=debussy-clair-de-lune）：BV1QK4y1T7to 罗曼耶卓独奏（318.997 s），**D♭ 大调 9/8 拍**（直方图恰为 D♭ 七声），拍=八分 114.84 BPM，beats_per_bar=9/ticks=18（新参数），65 小节 1471 音 74 待核（94.9% 逐条判定）。**首例非 4/4**：audiotake 加 `beats_per_bar`/`meter` 参数（默认 4/4 不动）；rubato 大，网格与和声估算只作参考（LESSONS 已注明置信度低的段落）。
- **yuna-truth**（?song=yuna-truth）：BV1St411H7Bs 原版 MV 剪至 267.2s（250s 后是片尾附片、全离调——两源 KTV/MV 同位置一致，按手册剪辑重跑）。F 大调（tonic=5）84.72 BPM 16 格，**1-20 小节 F 大调 → 21-24 C# 属准备 → 25 起整曲升 F# 大调**，92 小节 1634 音。Transkun 17.1%（人声+弦乐混合），组级+和弦相容 55 待核全为调外音（含 F# 段在 F 调视角下的固有标法；75-82 小节桥段置信度低，LESSONS 已注明）。先前「純K用」伴奏（BV1kXNSeEEMj）60s 后过薄已弃。
- **新沉淀**（audio-led-piano.md）：①CFG `beats_per_bar`/`meter` 参数化（9/8）②review 支持判定用未量化原始 t（量化漂移虚增待核：月光 281→74）③KTV/MV 后段附片的识别与剪辑处置（Truth）。
- 验收：三首浏览器全绿（无 NaN 无 JS 错、播放推进、力度标点+四和弦栏自动渲染；Truth tonic 修正后级数正确 F1级/C5级）。**`node handoff.cjs --test` 19/19、livecheck 27/27 全过**。月光 9/8 首例修了 `classical.js` 的 `pulseLights` 动态格数（24 格按 `row.pulse.length` 隐藏、9/8 按 6 音一组；date 回归保持）；Truth 尾音释放时值超出音频末尾导致 `duration=267.5` 而音频 267.215 → `audiotake.py` 的 `e` 以 `cfg['end']` 为上限（对其它曲目无影响），`yuna_truth_score.py` `end=267.215` 后重建。

## 2027-01-01 · 钢琴分手、音色和四和弦栏——接力验收完成（19/19）

根目录 `D:\项目库\1. Tool\FretGlass`，分支 wip/red-swan-movable-do，接手时 68c4de0，工作区干净。先看 [录音直出手册](skills/fretglass/references/audio-led-piano.md) 和 [通用提示](skills/fretglass/references/prompts.md)。先运行 `node handoff.cjs`，再看 [SWEET MEMORIES](http://127.0.0.1:48631/?song=sweet-memories) 54.2 秒、慢慢喜欢你 182.49 秒。旧 motion.js/score.js 循环指号，livecheck 只检查 1–5，未检查可弹性。旧 barTheory 有四和弦文字，#bars 仍跟随可见小节数。playable.cjs 已接入 take_catalog.cjs，未改 takes 原件。先读 [可弹性手册](skills/fretglass/references/playable-piano.md)。新四和弦行已试 28 首，音源冷启动已试。正在修手腕路径与重渲染分手，检查 .local-work/soundaudit/finalremix.log。不得回退其他协作者曲库。《回遊する想い》已由 a6b61cf 收录，29 小节、344 音，之前全站测试快照 19/19。

**接力验收（WorkBuddy，2027-01-01 15:20）**：`node handoff.cjs --test` 19/19 通过；`node chordrailcheck.cjs` 11 项全过；`node playable.cjs` 已跑 8 首主力曲（换手率约 10%，yukinohana 省 0 音、manman 省 122/1628）。固定案例实测达手册预期：SWEET MEMORIES 54.230s → 左手留 39、右手 58/61/63；慢慢喜欢你 182.486s → 15 音减为 6 音（左手 60/64/67 + 右手旋律壳 86/91/93）。浏览器实测 sweet-memories：状态栏「双手练习编配 · 合并或省去 69 音」、chordRail 4 格渲染正确、NOW 跟随、无 NaN 无 JS 错误。音源审计 soundaudit 全 18 曲 0 问题。**接力待办**：①manman 省 122 音偏多，抽查内声减音是否合理；②soundcheck 首次/再次播放同音色实测未落档；③队列 #4 blue-hour 转写未跑（源就绪）。

## 2027-01-01 · 眼鼻嘴（TAEYANG 纯钢琴伴奏版）已接入（19/19 通过）

- 源：B 站 BV1UB4y1R71T（BIGBANG太阳《眼鼻嘴》纯钢琴伴奏全曲，232.478 s，mapianist 谱源），纯钢琴无人声适合弹唱。备选 BV1ibhVzfEe1（伴奏搬运）、BV1p64y1X736（官方伴奏原版编曲）仅检索未采用。
- **eyes-nose-lips**（?song=eyes-nose-lips）：C 大调（tonic 0 / fifths 0；K-S 峰 C 0.826 与 Hooktheory/Chordify 官方 Key C、72 BPM、副歌 Fm–C–E–Am–C/G–F 完全一致；pianocheats 确认结尾整曲升 C♯），quarter ≈72.8 BPM，十六分网格 16 格/小节（k=4，median 0.050 / share25 0.897 / share40 0.965）。69 小节 1619 音，145 处待核（组级判定：503/1621=31% 无支持，Transkun 系统性漏内声部/八度低音如 G3×33、C4×22，如实保留）。
- 结构：1–3 前奏 C→Fm（bVI 借用）/ 4–16 主歌 C–Em–Am–E7–Fmaj7（E 为 V/vi）/ 17–41 副歌 iv–I 往返（F 大↔F 小是情绪开关）/ 42–50 副歌 3 / 51–59 桥段 Am7→Fadd9→Fm7→A♭maj7→C7 / 61–69 整曲升 C♯ 转调段（F♯m/A 收尾，A 是三音非错音）。
- 验收：livecheck OK、cursorcheck 0.014px、handoff --test 19/19、截图 0 JS 错误。**首 个 tonic=0 take 踩坑：audiotake 的 shift=0 分支跳过 piano-c.mp3 渲染导致 handoff 报缺媒体——已修（shift=0 时直接编码一份原调 mp3）**。
- 工作目录 `.local-work/eyes-nose-lips/`，job `.local-work/jobs/f7479463998b05031da3`。构建脚本 `eyes_nose_lips_score.py`。

## 2027-01-01 · 待办目标队列（Chris 交代，逐条做完再勾）

完整表见用户级 skill `C:\Users\23805\.workbuddy\skills\fretglass-audio-led-piano\SKILL.md`「当前目标队列」。摘要：

1. `yukinohana` 雪の華（中岛美嘉，纯钢琴伴奏）— **已完成**（B 大调 99 小节 1507 音，验收全绿，见下方条目）
2. `sweet-memories` SWEET MEMORIES（幾田りら ikura）— **已完成**（E♭ 大调 12/8 摇摆 69 小节 1666 音，验收全绿，见下方条目）
3. `eyes-nose-lips` 眼鼻嘴（TAEYANG，钢琴伴奏弹唱）— **已完成**（C 大调 69 小节 1619 音，f51c958，验收全绿）
4. `blue-hour` Blue Hour（岩崎太整，First Love 初恋 OST，弦乐+键盘多系统分析，参考 lilac）— **谱面已完成**（G 大调 35 小节 1015 音 6 待核，25-35 小节整曲升 A♭，见下方条目）；弦乐分轨已产出（ensemble job 7d69b36c），band 弦乐面板通用化待接入
5. `manman-xihuan-ni` 慢慢喜欢你（莫文蔚，钢琴伴奏弹唱）— **已完成**（G 大调 57 小节 1628 音，验收全绿，见下方条目）
6. `wo-ba-wo-zui-zui` 你把我灌醉（黄大炜，键盘都市感音色）— **已完成**（A 大调 77 小节 1326 音含整曲升 B♭ 尾段，验收全绿，见下方条目）
7. 功能：Departures 力度系统与实体力度标点 — **已完成**（00b764b：谱面 p/pp/mp/mf/f 符号 + 渐变箭头，含单小节内渐变检测；数据端旋律对比 ×1.9、伴奏调轻 ×0.78，见下方条目）
8. 换源：`sloboogie` 换 GLIM SPANKY 版 — **卡在音频**：B 站仅有官方コメント動画（BV1QK4y1X7n6，192s，1 分钟后是讲话非演奏）；B 站无完整版搬运；YouTube 拉流全部失败（方法问题已写入用户级 SKILL.md「待沉淀问题」，等更强模型沉淀方法）
9. `kiroro-mirai-he` 未来へ（Kiroro，KTV 伴奏版弹唱用）— **已完成**（F 大调 105 小节 4840 音 35 待核，见下方条目）
10. `debussy-clair-de-lune` 德彪西《月光》Clair de Lune — **已完成**（D♭ 大调 9/8 拍 65 小节 1471 音 74 待核，见下方条目；首例非 4/4 参数化）
11. `yuna-truth` Truth（伊藤由奈，弹唱用）— **已完成**（F 大调 92 小节 1634 音 55 待核，25 起整曲升 F#，见下方条目）

## 2027-01-01 · 你把我灌醉 已接入（验收全绿）

- 源：B 站 BV16sja6PEb5（键盘伴奏弹唱，284.723 s）。**wo-ba-wo-zui-zui**（?song=wo-ba-wo-zui-zui）：A 大调三证定案（直方图 A/E/D/C#/B/F# 调内七声、低音根音群 A/F/B/E、外部「A 调指法编配」谱和弦逐个对上——Aadd9/Esus4/F#m7/Dsus2/Bm11/副歌 D-E-C#m7；前奏谱面 Bm7b5 与外部谱 Dm6/A 同音异记；F 音来自 Dm6 与桥段 Fmaj13 的 bVI-bVII 上行），quarter≈68.0 BPM，十六分网格 16 格/小节（k=4，phase 0.805 / median 0.064 / share25 0.798，全家族最干净网格）。77 小节 1326 音。
- **整曲升调结构**：第 59-77 小节整曲结构和弦平移半音到 B♭（对应原曲最后升调，chord4 原 F 调谱尾段升 F# 同构）；第 49-53 小节桥段 Fmaj7-G-A 是 bVI-bVII-I 上行（原曲 Db-Eb-F 的 A 调呈现）。全局记谱 A 大调，升调段以临时记号呈现。
- Transkun 支持率 94.2%（逐条判定家族）：107 条待核（106 借用/转位和弦音双模型差异如实标注 + 1 调外孤立音）。vel mean 83.0/stdev 13.9 力度健康，无需塑形。
- 结构：1–4 前奏 / 5–16 主歌 A / 17–24 预副歌「哦爱」Bm7-E7 / 25–32 副歌 1（低音 A-G#-F# 半音下行）/ 33–40 主歌 B / 41–48 副歌 2 / 49–53 桥段 / 54–58 升调枢纽 A7-Dm7 / 59–77 B♭ 大调最终副歌与尾声。LESSONS 7 段。
- 验收：status 77 小节/107 处待核、staff 无 NaN、无 JS 错误、播放推进正常、力度标点自动渲染（bar 1「mp」）。媒体：piano-c.mp3（A→C 升 3 半音）+ 16 条分手音轨。
- 工作目录 `.local-work/wo-ba-wo-zui-zui/`，job `.local-work/jobs/7acd86d25a2f83e7b7d6`。构建脚本 `wo_ba_wo_zui_zui_score.py`。

## 2027-01-01 · 力度系统与实体力度标点已上线（队列 #7）

- **谱面标点（piano.js）**：逐小节 hit 平均 vel → pp/p/mp/mf/f 符号（<50/<60/<68/<76/<84 分档，斜体 Georgia 蓝色）画在小节号右侧，仅档位变化时显示；渐变箭头（hairpin）两种：跨小节 |Δ|≥4 时画在两小节之间（多小节页），**单小节页（takes 全是单页）另做小节内前半/后半对比 |Δ|≥4 画全宽箭头**，开口跨小节 ±7、小节内 ±10。无 vel 的古典谱整块静默跳过。DOM 类 `.dynMark` / `.hairpin[data-dir=cresc|decresc]`。
- **数据端（takes/departures.json 塑形）**：原 vel 分布压缩（mean 74.9 / stdev 9.0，「哐哐砸下去」根因）。塑形：每帧最高音=旋律（对比 ×1.9 → stdev 18.6），其余=伴奏统一 ×0.78（mean 76→59，「和弦弹得轻」），钳制 30–118。备份 `.local-work/departures.vel-shape-backup.json`；脚本 `.local-work/shape_departures_vel.py`。
- 验收：departures 小节 1「p」、小节 17「p」+ 渐弱箭头（66→30）DOM/截图确认；播放无 JS 错误。新 take（慢慢喜欢你）自动获得标点（小节 1「mp」）。

## 2027-01-01 · 慢慢喜欢你 已接入（验收全绿）

- 源：B 站 BV1YU2HYkEZd（钢琴伴奏弹唱，221.376 s）。**manman-xihuan-ni**（?song=manman-xihuan-ni）：G 大调三证定案（直方图前 7 名恰好 G 大调七声音集 G332/A309/D237/B190/E152/C132/F#107；低音根音群 B/G/A/E 对应 Bm/G/Am/Em；91jtp「G 调指法编配」和弦进行逐个对上——G Am7 G/B Bm E7 C A7 D Em Cmaj7 Cm，C#=A7 三音、D#=B7/Cm、G#=E7 全部互证），quarter≈65.4 BPM（外部谱拍速 70，本伴奏源更慢），十六分网格 16 格/小节（k=4，phase 0.897 / share25 0.613）。57 小节 1628 音。
- **Transkun 稀疏（仅 628 音，支持率 30.4%）**——与眼鼻嘴同档但性质不同：伴奏稀疏织体，主模型是可信丰富轨。§5 组级判定升级为**和弦相容过滤**：调外音先查整小节两和弦并集 + 邻小节过渡和弦的和弦音（雪の華教训的推广），相容即合法不标；86 条待核（调外孤立音 + 弱音 vel<55），无「仅主模型」噪声条目。
- 结构：1–4 前奏属链（E7–Asus4）/ 5–16 主歌（Gmaj7–Am–B7–Em，bar 14 Gm 小调借用）/ 17–28 副歌（B7–Em–D–C 主线，bar 27 Cm「老去」调色）/ 29–32 A7–Cm–C–Cmaj7 桥句 / 33–40 主歌 B 稀疏伴奏 / 41–48 副歌反复 / 49–57 尾声（Cm 两次 + Cmaj7–G 收束）。LESSONS 7 段。
- 验收：status 57 小节/86 处待核、staff 无 NaN、无 JS 错误、播放推进正常、力度标点自动渲染（bar 1「mp」）。媒体：piano-c.mp3（G→C 降 7 半音）+ 16 条分手音轨。
- 工作目录 `.local-work/manman-xihuan-ni/`，job `.local-work/jobs/4a5370d102c7815a720c`。构建脚本 `manman_xihuan_ni_score.py`。

## 2027-01-01 · 心做し（majiko 版钢琴声部）已接入（19/19 通过）

- 源：B 站 BV1ot42147Kp（飞鱼_P 用 Roland JUNO-DS88 实录 majiko 版乐队排练的钢琴声部，277.717 s，附谱）。蝶々P 原曲（GUMI Vocaloid），majiko 翻唱为著名编曲；本源纯钢琴无人声，正是用户要的弹唱伴奏。「majiko 纯伴奏」BV1v8t5eoEA5 已失效（-404），BV1vxt5e8ELF（和声版伴奏）与 BV1cF411P7iF（原曲 OFF VOCAL）仅检索未采用。
- **kokorozuki**（?song=kokorozuki）：C♯ 大调三证定案（直方图音级 {C♯,D♯,E♯(F),F♯,G♯,A♯,B♯(C)} 全中、和弦根音群 A♯m7/C♯/F♯/G♯/D♯m7b5/F♯m、外部 Chordify 官方 LIVE 频道和弦一致）——但 **fifths=7 让 staff 调号第 7 个升号 y=NaN、livecheck 反复 fail**，改写等价 D♭ 大调（fifths=-5, tonic=1）后全绿。quarter ≈83.35 BPM（外部 ChordU 83.65），十六分网格 16 格/小节（k=4，median 0.045 / share25 0.954）。94 小节 1592 音，52 处待核。
- 支持率 74.6%（405/1595 无支持，电钢琴密集织体）→ §5 组级判定 51 条（弱音/整组小可疑/借用和弦音）；另收 1 条组级豁免漏标的 bar 94 G♯6（八度误报疑点，keep 标注建议对照音频）。
- 结构：1–8 前奏固定音型（A♯m7→C♯sus4「低音落—琶音应」）/ 9–16 主歌 A 加厚 / 17–28 主歌 B（bar 25 属准备）/ 29–36 副歌 1（F♯add9 落下）/ 37–47 间奏稀疏摇摆（bar 41 C4 还原记号）/ 48–60 副歌 2 双手八度（F6 顶点）/ 61 桥段大留白 + bar 69 全休止 / 70–87 最终副歌最厚织体 / 88–94 尾奏回前奏收 C♯。
- 验收：livecheck OK（94 bars/1592 notes/277.717s）、cursorcheck 0.015px、handoff --test 19/19、截图 0 JS 错误。媒体：piano-c.mp3（D♭→C 降半音）+ 16 条分手音轨已渲染。
- 工作目录 `.local-work/kokorozuki/`，job `.local-work/jobs/7bdce3fee60911cc807c`。构建脚本 `kokorozuki_score.py`。

## 2027-01-01 · 金风玉露 已接入（19/19 通过）

- 源：B 站 BV15V4y1X7s2（钢铁女侠V 真钢琴独奏，103.398 s）。陈致逸《天涯明月刀》七夕主题配乐；原版 2015 民乐初版，2016 ReMastered 实录版以钢琴+竖琴为核心对话声部。**变奏家族**：金风玉露/ReMastered/爱意（金风玉露变奏）/风月缠绵（Bossa）/星河良宵/夜雨迟（夜语迟，也很想很想你 OST）是同一段旋律的多个官方名字，用户报的名字可能只对应其中一个变体——先理清家族再确认目标版本。
- **jinfeng-yulu**（?song=jinfeng-yulu）：G 大调（tonic 7 / fifths 1；K-S 峰误指 F 大调——五声直方图 {G,A,B,D,E} 是 G 大调五声、C 调内、F♯ 导音；外部 MIDI 参考 90 BPM/4/4 与 G4–A5 音域印证），quarter ≈87.6 BPM，十六分网格 16 格/小节（k=4，median 0.075 / share25 0.834 / share40 0.948）。35 小节 462 音，14 处待核（钢琴独奏支持率 93.5%，逐条判定：11 弱音 + 3 组仅主模型）。
- 结构：1–2 引子（D5–E5–G5–B5 上行动机）/ 3–9 主题 A（钟摆动机，bar 7 B7 的 D♯ 导音）/ 10–17 琶音织体 B 段（bar 11 F♯m7♭5 借用色彩）/ 18–20 十六分华彩与 Em 摇摆 / 21–23 推高潮（Bm7→Esus4→A7→D7 级进爬升）/ 24–28 高音顶点（E6–G6–A6–B6–D7 流星华彩）/ 29 高潮后大留白（原曲刻意设计，别补音）/ 30–35 尾声再现，G5 单音收束。
- 验收：livecheck OK（35 bars/462 notes/103.398s）、cursorcheck 0.014px、handoff --test 19/19、截图 0 JS 错误。媒体：piano-c.mp3（G→C 升 5 半音）+ 16 条分手音轨已渲染。
- 工作目录 `.local-work/jinfeng-yulu/`，job `.local-work/jobs/958d87f55f7867f0584e`。构建脚本 `jinfeng_yulu_score.py`。

## 2027-01-01 · 赛丽亚的旅馆 (ACT.5-大转移前) Gate New 已接入（19/19 通过）

- 源：B 站 BV1ve411174W（DNF 官方 OST《旅途的回响》曲目 Gate New 的搬运，103.421 s）。BGM 本身是钢琴曲（+合成器铺底），直接扒原曲，不经改编。用户点名的 "(ACT.5-大转移前)" = 官方曲目名，勿与 ACT.1-4 版（Gate）、大转移后版混淆——Cuppix 的 #7/#9/#53/#54 分别是这几个不同版本。
- **seria-gate-new**（?song=seria-gate-new）：E♭ 大调（tonic 3 / fifths −3；K-S 峰误指 E 大调——直方图七音级 {0,1,3,5,7,8,10} 恰是 E♭ 调内全集、和弦根音群 Fm/Cm7/B♭m/D♭maj7/A♭ 三证复核后定 E♭），quarter ≈65.4 BPM，十六分网格 16 格/小节（k=4，median 0.036 / share25 0.883，本次 probe 干净胜出）。28 小节 1010 音 302 组起音，5 处待核。
- **Transkun 支持率仅 25%（760/1014 无支持）**：BGM 是钢琴+铺底的密集琶音织体（~10 音/秒），纯钢琴模型召回低。按 §5 >50% 规则走**和声孤立音**判定——全曲严格在 E♭ 调内，仅 5 个调外孤立音（A×3、F♯×2，降六度/经过色）。**谱面为 ByteDance 主模型初稿，以音频为准**，已写进 attribution。
- 结构：1–4 引子花火（冲到 C7 高音区）/ 5–12 主题（A♭3–B♭3–D♭4–E♭4 循环琶音织体，bar 12 E♭1 八度低音）/ 13–19 展开（bar 16 F♯4 调外色、bar 18 E 低音滑进）/ 20–22 消散段（大片留白，易抢拍）/ 23–25 安静重述（bar 25 G7 属七准备，B3 还原记号）/ 26–28 终止花火。
- 验收：livecheck OK（28 bars/1010 notes/103.421s）、cursorcheck 0.015px、handoff --test 19/19、截图 0 JS 错误。媒体：piano-c.mp3（E♭→C 升 3 半音）+ 16 条分手音轨已渲染（wav 已清）。
- 工作目录 `.local-work/seria-gate-new/`，job `.local-work/jobs/02275b51357404129b16`。构建脚本 `seria_gate_new_score.py`。
- 手册沉淀：§3 调性判定升级为「直方图七音级全中 + 和弦根音成群 + 低音收束」三证合一（新增移调假峰案例）。
- ⚠️ **2027-01-01 17:00 Chris 反馈（待高级 AI 修）**：「还是很粗糙，是不是做了一半？他跳得很快，一点都不符合曲谱子那个时候的动作」；前任尚未用 playable-piano「双手易学与复核」修过。已实测：`handsReady=true`、指尖到目标键距离≈0、手中心平均步长 L1.92/R1.77 白键每帧、峰值 22.7/22.1 键/s（与已验收曲同量级，快跳 75 次 vs sweet-memories 140）；嫌疑：16 分密集和弦下 `assignFingers`/`pre`/`span` take 特化换指生硬、25% 支持率未逐音审核、四和弦栏 D#7/D#m7 和弦名可疑。接力词与探针路径见用户级 skill `fretglass-audio-led-piano/SKILL.md` 顶部 🔁 节。

## 2027-01-01 · Maiden's Longing 环佩凭栏望千帆 已接入（19/19 通过）

- 源：B 站 BV1ev4y1M7Kw（Peirato 编配、B 站 UP 真钢琴演奏，74.582 s）。原曲是 HOYO-MiX《神岩阅世之行》EP 的璃月云来海白天 BGM（独奏乐器古筝，无官方钢琴版），「钢琴版」即同人改编。备选：BV1vo4y1U7Hr（钢琴演奏版）、BV1MZ4y1Z75X（Peirato 原编配 Synthesia，仅对照）；BV1CS4y1z7bD 是原琴/freepiano 游戏音源，排除。
- **maidens-longing**（?song=maidens-longing）：E 大调（tonic 4 / fifths 4；外部三重印证——原曲古筝 1=E、poppiano 4♯、MuseScore E/C♯m），quarter ≈114.8 BPM，十六分网格 16 格/小节（k=4，phase 0.754）。33 小节 233 音 122 组起音，31 处待核。结构：1–5 引子 / 6–15 主歌（E4–F♯4–G♯4–B4 上行动机两次） / 16 过渡（D4 借用降七级，有 Transkun 支持不进 review） / 17–25 高音副歌（C♯6/D♯6 线） / 26–28 重现 / 29–33 尾声。段落起点 1/6/17/26/29 非 4 的倍数——与原曲录音段落时间（35s/54s/60s）逐一吻合，是曲目本身乐句结构，不是丢拍。
- **网格判别新案例（沉淀进手册 §2）**：probe 四个 k 全不达标（k=4 share25 0.811 差 4 分）时，用「拍内起音位置直方图 + IOI 分位数」实锤：56.79 拍轨内起音聚在 pos 0/4 → 56.79 是半拍层，真拍点 114.84；melody 步进 0.50s = 四分、和弦每 ~2.0s = 小节、fill 0.13–0.15s = 十六分，与 MuseScore 18 小节/37s 反推的 quarter≈116 一致。k=6 share25 最高是细网格假象（median 更差、24 格拍点灯不支持），弃用。
- **K-S 五声假象（沉淀进手册 §3）**：五声音阶直方图的 K-S 峰值落在 G♯ 大调（r=0.911），是假象——五声集合 {E,G♯,A,B,C♯} 是 E 大调子集，调性以外部资料+终止式判定，不照抄 K-S 峰。
- review 44/233=18.9% 无支持 → 组级判定（§5），31 条：27 弱音 vel<50（多为左手弱踏板音，声道佐证多）、2 条 B♯ 导音（bar 12/31 的 G♯7 三音，C 记谱）、3 条整组无支持 Aadd9 和弦音。结尾 bar 32 全休止 + bar 33 落 B+G♯（sus 色彩，原曲是循环 BGM 的自然收束）。
- 验收：livecheck OK（33 bars/233 notes/74.582s）、cursorcheck 0.014px、handoff --test 19/19、截图 0 JS 错误。媒体：piano-c.mp3（E→C 降 4 半音）+ 16 条分手音轨已渲染（wav 已清）。
- 工作目录 `.local-work/maidens-longing/`，job `.local-work/jobs/a0f25e369e14befc9d9c`，声道佐证 `.local-work/maidens-longing/channel{0,1}.json`。构建脚本 `maidens_longing_score.py`。

## 2027-01-01 · スローなブギにしてくれ（I want you）已接入

- 源：B 站 BV1MB4y1578h 南佳孝原版录音（193.050 s，全乐队+人声）。B 站原版 MV（BV1sSZ4YqEfM）是充电专属视频；YouTube 昭和カラオケ消音版（5tCueV7bIbg）与 yt-dlp 全客户端均被 Google bot 检测拦截，CDP 拉真实 Chrome 也被 sorry 页拦（干净实例无登录态）。用户选择直接扒原曲。
- **sloboogie**（?song=sloboogie）：B 大调（tonic 11 / fifths 5，getsongkey 与 mymusicsheet 贝斯谱双重印证），quarter ≈78.3 BPM，三连音 shuffle 网格 12 格/小节（k=3，phase 0.857，残差中位 0.110）。62 小节 1104 音 393 组起音，19 处待核。
- 结构：1–48 B 大调主体（开场 F#9 riff、主歌 boogie 左手型、24 桥段全开、33 留白、39 半音低音走线），**49–62 升半音转调段（B→C）**，61–62 是教科书 C7 boogie 尾奏 vamp（C3–E3–Bb3–C4 三连音滚动）。
- **review 规则再升级**：全乐队源 Transkun 支持率仅 19%，"无第二模型支持"彻底无信号——逐条 review 不再生成；改为**和声孤立音**规则（不在局部和弦 ±1 半音容许内、也不属于布鲁斯七度容许集 {A,D,E 自然音} 的音才进复核）。布鲁斯属七的 b7（B7 的 A、E7 的 D、F#7 的 E）是结构性声音，一律不标。
- 验收待跑：livecheck / cursorcheck / handoff --test。

## 2027-01-01 · 三连跑：花水木伴奏（弹唱）、Departures、未白镇（19/19 通过）

用户要求：花水木要的是**弹唱伴奏**不是独奏（选源规则升级见手册 0b 节），另加两首。三个 take 同日接入：

- **花水木伴奏 hanamizuki-ac**（?song=hanamizuki-ac）：B 站 BV1UF411F7Am **p02 纯伴奏版**（DGX-670 钢琴伴奏，无人声，106.741 秒）。D 大调（弹唱调，与広橋独奏版 E 大调不同），16 格/小节，quarter ≈70.8 BPM，phase 0.851。30 小节 581 音 230 组起音，17 处待核。谱面只有伴奏（旋律在音频里不存在，用户自己唱）。**1:47 是示范伴奏短版，循环弹唱用**。
- **Departures departures**（?song=departures）：B 站 BV1WU4y1v7iN【ピアノ伴奏】（无人声钢琴伴奏，256.859 秒）。D 大调主调，16 格/小节，phase 0.763，rubato 大。73 小节 1966 音 671 组起音，135 处待核。**和声结构：主歌含原曲标志性的 Gm/Bb 借用群（调外是编曲本身）；49–56 转调枢纽（A#m7b5/G#m7b5）；57–71 整段转 A 大调（G#/D# 是调内音，不要当错音）；72–73 回落 D 收束**。Transkun 支持率 73%（伴奏混音含弦乐层，纯钢琴模型召回低，tol 放宽无效——音色问题非对齐问题）。
- **未白镇 littleroot**（?song=littleroot）：B 站 BV1rcU5zUEvB 宙斯乐谱钢琴演奏（154.947 秒）。F 大调，**8 格/小节（八分网格）**，quarter ≈110 BPM，phase 0.868（残差中位 0.022，全库最干净的网格）。67 小节 1024 音 481 组起音，27 处待核。A7（V/V）的 C# 是规律功能音；Bm7b5 的 B natural 少量核对。

**规则升级（写进手册 §5）**：review 改为**和弦组级判定**——按 (bar,t) 分组，组内多数有 Transkun 支持则整组可信；只收"整组无支持且组≤3音""vel<50 弱音""孤立调外音"三类。整组和弦调外（借用和弦）与系统性转调不逐条，lessons 说明。依据：三首组级统计 full 214/230、559/671、478/481。

**audiotake.py 修复**：模型同刻同手同音重复导致 build 断言失败（Departures t=76.94 m=90），加 (tick,pitch,hand) 去重取 vel 最大者。

验收：livecheck ×3、cursorcheck ×3（seek ≤0.013px）、handoff --test 19/19、截图三页 0 JS 错误。媒体：C 调副本 + 16 条分手音轨已渲染（wav 已清）。

## 2027-01-01 · 《花水木 ハナミズキ》谱音初稿已接入（19/19 通过）

根目录 `D:\项目库\1. Tool\FretGlass`，分支 wip/red-swan-movable-do，基线 a6b61cf。**新路线文档**：[录音直出钢琴谱](skills/fretglass/references/audio-led-piano.md)（无谱钢琴独奏的第 0–9 步、判读表与排错表），通用构建库根目录 `audiotake.py`，本曲配置 `hanamizuki_score.py`。素材：B站 BV1KT411c7g3（広橋真紀子 钢琴独奏，331.325 秒）。本地 `.local-work/hanamizuki/recording/hanamizuki.m4a`，工作目录 `.local-work/hanamizuki/`。双模型缓存 `.local-work/jobs/d179ffc5ef12b3e839ce`（ByteDance + Transkun，左右声道在 `.local-work/hanamizuki/channel{0,1}.json`，仅作存在性佐证，对分手无区分力）。全曲 87 小节、1567 音、878 组起音、221 段踏板、18 段练习、59 处待核，E 大调（tonic 4 / fifths 4），4/4，十六分网格 16 pulses/小节（约 65.4 BPM，有 rubato，由 librosa 节拍 + 起音相位 0.827 解出；段落起点 1/5/6/14/17/25/33/49/65/77 全为 4 的整数倍）。已接 [花水木](http://127.0.0.1:48631/?song=hanamizuki)。构建：`.\.local-work\audio\Scripts\python.exe -B -X utf8 hanamizuki_score.py --check`，`--media` 生成 piano-c.mp3（E→C 降 4 半音）并调 classical_stems.render('hanamizuki')，`--evidence` 列 Transkun 未报的音。分手音轨 16 个 mp3 在 `.local-work/hands/hanamizuki/`（中间 WAV 已删）。`classical.js` 拍点灯改为 16 格并按 pulse 长度/4 分组（12→3、16→4、8→2，修正火花原先按 2 分组）。`node livecheck.cjs hanamizuki`、`node cursorcheck.cjs hanamizuki`、`node livecheck.cjs huohua`、`node handoff.cjs --test` 19/19 通过。待核 59 条 = 39 个仅主模型音（多数有左/右声道佐证或为和弦音）+ 22 个调外音（21 个 C 记 B♯、1 个 A♯4 下助音，去重后并入）。已知量化取舍：26 组（59 个起音）在 rubato 处被并到同一格，13 个起音较模型原始时间偏移 >100 ms（p99 106 ms，90% 在 34 ms 内），后续可按局部相位重排。素材与版本限制见 sources.md。

## 2027-01-01 · 《火花 Sparkle》谱音初稿已接入（19/19 通过）

根目录 `D://项目库//1. Tool\FretGlass`，分支 wip/red-swan-movable-do。素材：B站 BV11Y4y1E7th（Lazypianist 钢琴改编演奏，372.906 秒）。本地 `.local-work/huohua/recording/huohua.m4a`，工作目录 `.local-work/huohua/`。双模型缓存 `.local-work/jobs/5ff872c11459c0e2c6f4`（ByteDance 约 2931 音 + Transkun，左右声道另测在 `.local-work/huohua/channel{0,1}.json`，对分手无区分力，勿据此改手）。全曲 187 小节、2928 音、1646 组起音、13 段练习、10 处待核，B 大调（tonic 11 / fifths 5），4/4，三连音网格 12 pulses/小节（约 123 BPM，由 librosa 节拍 + 起音相位 0.777 拍/格解出）。构建：`.local-work/audio/Scripts/python.exe -B -X utf8 huohua_score.py --check`（读 job 的 practice.json、small.json 与 `.local-work/huohua/beats.npy`），`--media` 生成 piano-c.mp3 并调 classical_stems.render('huohua') 渲染分手音轨。入口 [火花](http://127.0.0.1:48631/?song=huohua)。`node livecheck.cjs huohua`、`node cursorcheck.cjs huohua`、`node handoff.cjs --test` 19/19 通过。

## 2027-01-01 · 《回遊する想い》谱音初稿已接入

根目录 `D:\项目库\1. Tool\FretGlass`，分支 wip/red-swan-movable-do，起点 2b7ac1d（鲁夫特已推送）。接手先读 [固定提示](skills/fretglass/references/prompts.md)。B站 BV1Ysj5znEVa 第20段 cid 30151872340，.local-work/kaiyu/recording/kaiyu.m4a 与 wav 同起点 115.728 秒。执行 `python -B -X utf8 skills/fretglass/scripts/run.py dual .local-work/kaiyu/recording/kaiyu.wav --brief`，应有双引擎与时间轴。本机缓存 .local-work/jobs/52839c461f7370ae835e，双模型已跑，左右声道另测。已听全曲，17、19 小节未听见改编谱 D7 经过音，99.37–103.19 不补余振。已建 [原声入口](http://127.0.0.1:48631/?song=kaiyu)，29 小节、203 组、344 键、12 练习段。先执行 `.\.local-work\audio\Scripts\python.exe -B -X utf8 kaiyu_score.py --check` 与 `node handoff.cjs`。页面与磁盘一致，原声双手、C 调与分手文件已生成；浏览器验收 19/19 通过（与火花同批）。CaliMelodies 公开预览只作改编参照，不能直接套入录音。音频与预览只放本地。

## 2027-01-01 · 鲁夫特 153 个手型外音动态教学（19/19 通过）

根目录 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`，基线 0de2f51。先看 [接手提示](skills/fretglass/references/prompts.md)，执行 `node gripaudit.cjs luft_grips.config.json` 应见 153 个 outside、662 个音。起点为 [实弹估计](http://127.0.0.1:48631/?song=luft&view=guitar&mode=partial&bar=2)。实际是 97 组多音拨弦。已用 griphear.py 生成 153 个参考音与 0.65 倍速分轨配对，在 .local-work/luft/evidence/listen.wav 按 listen.csv 逐个复听。grip_excursions.cjs 给出连续动作和临时指型。luft-outside.json 已产出，41 个音证据较强，112 个音有重叠等疑点，无足够替换依据。复跑 `.\.local-work\audio\Scripts\python.exe -B -X utf8 luft_outside.py --check`，再跑同解释器的 griphear.py。证据和手型已提交 f66a157。excursion_view.js 接入实弹估计页，[外音 2](http://127.0.0.1:48631/?song=luft&view=guitar&outside=2) 可切从和弦和连着弹。人工浏览器测试 0.65 倍循环与 360–1440 宽切换，指板高度稳定。界面 52b6193。node outsidecheck.cjs --table 已通过，node handoff.cjs --test 已通过 19/19。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
node handoff.cjs
python -B -X utf8 skills/fretglass/scripts/run.py outside
```

成功会输出 Luft outside OK 和 Outside OK。逐音动作表在 `.local-work/luft/evidence/鲁夫特空港-153个手型外音.csv`，和 listen.wav 每 0.95 秒一项的序号一致。每次对比两套手型的真实接触范围，至少检查第 2 节第 9–15 拨小横按、第 35 节只抬小指、第 42 节 9 品移把与就近替代。下一步只有拿到同版实拍或更干净的录音再处理待核音。分轨同频不足以改谱。原始 TAB、整扫和钢琴居中不得改写。

## 2026-12-31 · 已交付鲁夫特减弦练习与钢琴居中

先读 [通用和专项提示词](skills/fretglass/references/prompts.md) 与 [整扫到双音](skills/fretglass/references/guitar-board.md)。分支 `wip/red-swan-movable-do`，基线 8a0c844，钢琴 686fd3e，吉他 c9b3988。直接验证 [森林小屋双手](http://127.0.0.1:48631/?song=forest)、[弹唱整扫示范](http://127.0.0.1:48631/?song=luft&view=guitar&bar=1&listen=guide)、[实弹估计](http://127.0.0.1:48631/?song=luft&view=guitar&mode=partial&bar=1)。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
node handoff.cjs
node pianocentercheck.cjs
python -B -X utf8 skills/fretglass/scripts/run.py grips
```

- 入口核对通过，18/18 浏览器回归、golden 和 wave 通过。若入口离线，先查 FretGlass Service 计划任务。改 JS 后 `node build.cjs`，再 `node handoff.cjs --test`。网页 player.js 读取 player.portable.js，禁止发布带录音的本地 player.js。
- 钢琴 main.js / motion.js 双手镜头固定于 52 个白键的中点，单手特写保留边界。森林小屋 2 秒时 1920×912 两边各 25px，播放、缩窗、切曲、指尖与键色都核过。不要按曲目音域给双手画面重新取中心。
- 吉他沿用 luft.json、luft-guitar.json。luft_grips.json 保存手型，luft_practice.cjs 配置本曲，grip_engine.cjs 推导留指与等音换弦，grip_view.js 和 luft_views.js 呈现。clock.js 按同一时钟派发钢弦采样，来源见 bank.cjs 和 SONIVOX-LICENSE.txt。切练法不替换原录音。验收应见 1089 attacks、74 grips，前 8 小节无名指留 2 弦 3 品。
- 下一首先用 `node gripaudit.cjs luft_grips.config.json` 验样例，然后另建配置、手型和歌曲入口。配置预检不会自动发布。153 个底形外音仍是原谱候选，若有同版机位可进一步复核指法。第 46–53 小节原吉他休止，补配只给练习。请勿覆盖原谱、把建议当成实拍或重新加模拟吉他手。

## 2026-12-31 · 萨蒂九音复听和分手复核已完成

**新助手先复制 [通用接手和专项提示词](skills/fretglass/references/prompts.md)**，再按需看 [从零到验收](skills/fretglass/references/from-zero.md)。GitHub 分支 `wip/red-swan-movable-do`，本轮功能 cfdb9f9，前一版 38ed88b。在仓库根目录执行 `node takeaudit.cjs`。静态检查只需 Node 与 Git 内五份文件，看到 Satie scores OK 表示 455/451 键、49 处分手和 9 处处理与记录相符。没有本机录音时不可声称完成试听。

本机 [Olga 第 68 小节](http://127.0.0.1:48631/?song=satie&bar=68) · [Kevin 清亮版第 24 小节](http://127.0.0.1:48631/?song=satie-clear&bar=24)

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
node handoff.cjs
.\.local-work\audio\Scripts\python.exe -B -X utf8 test_practice_take.py
python -B -X utf8 skills/fretglass/scripts/run.py take satie --check --clips --frames
node takehear.cjs
```

- 已验。366 项可读，浏览器 15/15，离线 6/6，golden 通过。两份谱复现后显示 PASS。手型核对页在 .local-work/satie/hand-review，试听疑点在各版本 review-clips，七段浏览器实播输出在 .local-work/satie/monitor。失败先查输入版本、FretGlass Service、practice.log 和实际加载包。
- 保留基线。take_align.py 只按 recipes/satie.json 的 reviewedKeys 对单次演奏处理。原始 455 键与 missing 不改，未定项看 pending。take_review.py 比对谱表和指法视频，结果见 recipes/satie-hands.json。不要把谱表、实拍分手和建议指号混用。
- 仍待核。Olga 157.214 秒的 D3 与 D2 倍频重叠，先保留参考谱。若得到同次演奏的清晰键盘画面再核。清亮版省去 4 次未听清独立起音的按键，详见 PROGRESS.md。历史章节中的 455/455 和 8 个未核音已被本次结论更新。

## 2026-12-31 · 萨蒂两份录音与可复用扒谱流程

`D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`。功能提交 7572372，前一版 d22f97d。打开 [Olga 默认版](http://127.0.0.1:48631/?song=satie) 或 [Kevin 清亮版](http://127.0.0.1:48631/?song=satie-clear)。新曲直接读 [从零到验收](skills/fretglass/references/from-zero.md)，开头有可粘贴的接手指令。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
node handoff.cjs
.\.local-work\audio\Scripts\python.exe -B -X utf8 test_practice_take.py
python -B -X utf8 skills/fretglass/scripts/run.py take satie --check --clips
```

- 成功信号为入口与磁盘一致、366 项可读、最近 15 项 OK、4 项离线测试 OK、Reproduced 两次和 PASS 两个链接。测试包含页面实际播音、左右手、C 调、各小节跳转、每版 188 组落键、循环中换演奏。若服务离线，先查计划任务 FretGlass Service。若页面与磁盘不同，先核启动目录和 player.portable.js。若复算不同，先比较两份谱，勿覆盖已验版本。
- `recipes/satie.json` 描述来源、个别变音、和声和 17 段练法。satie_public.py 和 satie_reference.py 核对公开谱和指法画面，satie_audio.py 保留第二个视频的演奏原流。practice_take.py 调用 take_reference.py、take_audio.py、take_align.py。配方和发布谱分别在 recipes 与 takes。take_catalog.cjs 和 takes.js 按曲目分组，切换只映射小节及拍内比例。改完配方只在本机 `take satie --publish`，再 `--check`。不得推送本地素材、缓存、原始日志、模型或含录音的 player.js。
- 下一步听 `.local-work/satie/review-clips/index.txt` 所列第 68 节 157.214 秒 D3，前一拍低音 D2 的倍频会干扰。清亮版另有 8 个待核音及 3 个额外候选，见 PROGRESS.md。无明确证据保留谱写法。两份录音不可套用彼此的秒数或第 19 节变音，换手与用指要区分。原声和指法视频来源见 [来源索引](skills/fretglass/references/sources.md)。

## 2026-12-31 · 海港旧版与五首指针修复，14/14 回归通过

- 目录 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`，五首小节内指针 a181228。原服务入口 http://127.0.0.1:48631/?song=luft&bar=17。先执行 `node handoff.cjs` 检查运行包、330 项媒体和最近验收记录。再执行 `node cursorcheck.cjs` 和 `node luftcheck.cjs`。
- 已验五首及海港共 28 小节的 924 个时间点与实播。旧曲的版本差异见 CHOPIN-HANDOFF.md。海港 P1 的 12 段、钢琴、固定指板、鼓组、音轨与重建命令见 LUFT-HANDOFF.md。第 51–52 节的三组和声和两处军鼓连击已显示。只推代码、谱面和说明。本机音频、模型与带音频的 player.js 均不能推送。
- 进行中。额外检查窄屏下超密华彩的小节内翻页，避免最后几音独占一整屏并使指针加速。尚未在实体 iPad 上核对声音，海港分谱保留推测。

## 2026-12-31 · 海港旧版 P1 入口已接通，分轨练习复测中

- `D:\项目库\1. Tool\FretGlass` 分支 `wip/red-swan-movable-do`，五曲指针已存 a181228。`node handoff.cjs` 验证 48631 与磁盘一致、330 项资源可读取。访问 http://127.0.0.1:48631/?song=luft&bar=17，`node luftcheck.cjs` 首次通过，六轨能出声，播放中和暂停切换、390px 触控、回到月光正常。`luft_score.py` 生成 53 小节、415 钢琴音、491 鼓点。`luft_guitar.py` 生成 236 组 662 音。三份练习数据为估计，不能当原版总谱。正在检查鼓花、转调、换乐器和练习提示。下一步 `node build.cjs` 后 `node handoff.cjs --test`，不要上传 .local-work。

## 2026-12-30 · 五首游标复测通过，海港分谱制作中

- `D:\项目库\1. Tool\FretGlass`，`wip/red-swan-movable-do`，基线 cfa0043。`node cursorcheck.cjs` 已分批实跑，通过月光、夜曲、巴赫、原神、约会 21 小节 693 个时点及连续播放。`piano.js` 让游标与踏板共享每小节的时间比例，拥挤时只移动音符。音频速度未改。月光和夜曲的分手音源已重建。下一步仅使用 P1 做海港原声与练习分谱，构建和重启后跑 `node handoff.cjs --test`。

## 2026-12-30 · 海港合奏和五首旧曲复核中

- 目录 D:\项目库\1. Tool\FretGlass，wip/red-swan-movable-do，基线 cfa0043。先执行 `node handoff.cjs`。旧入口 http://127.0.0.1:48631/ 正常。新增 BV1cA4y1o7TW 第 1 段「鲁夫特悬空海港（旧）」102.8644 s，不用第 2 段，.local-work/luft 下已生成 mix/piano/guitar/drums/bass/other 同步音轨，尚未接入。预定入口 ?song=luft。
- 正在以 YourMT3+、Beat This!、ADTOF 交叉验证，保留基准和同版原音。旧谱校准后重建受影响的音轨及便携包，勿提交原音频、外部模型、player.js。

## 2026-12-30 · 五首录音已接入，先看这里

- 目录 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`，本轮前四首 73cf0b3，随后加入《约会》。在 PowerShell 执行 `Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'`、`node handoff.cjs`、`node livecheck.cjs date`。应看到入口与磁盘一致、307 个资源、12 项 OK，约会 77 小节 631 音。打开 [约会](http://127.0.0.1:48631/?song=date)，按空格，底部音源选「钢琴分离 · 估算」，再试只听左手。上方练习段可循环。切到 [第 75 小节](http://127.0.0.1:48631/?song=date&bar=75) 有可省略八度的说明。
- [夜曲](http://127.0.0.1:48631/?song=chopin) 与 [月光](http://127.0.0.1:48631/?song=moonlight) 默认全曲原声，保留教师片段与等速全谱。[巴赫](http://127.0.0.1:48631/?song=bach) 两次反复各自定时。[原神](http://127.0.0.1:48631/?song=genshin) 只保留首段双手常速。详细来源、复现命令和待人工复听点见 [CHOPIN-HANDOFF.md](CHOPIN-HANDOFF.md) 首节。
- 本机 48631 由计划任务 FretGlass Service 启动，失败先核对 server.cjs 监听目录和资源白名单。未运行可执行 `Start-ScheduledTask -TaskName 'FretGlass Service'`。前端由 classical.js、score.js、piano.js、motion.js、solo.js 和 tonality.js 共同驱动，改后 `node build.cjs`，验证 `node handoff.cjs --test` 和 `python -X utf8 skills/fretglass/scripts/run.py golden --brief`。只提交 player.portable.js，不提交 player.js、.local-work、音视频、缓存。不可用采样替代默认原声，不要将估计指法、配器或踏板宣称为实拍。

## 2026-12-30 · 肖邦第 7、32 小节手型与踏板

- 目录 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`，基线 f9c4b82。刷新 [第 7 小节](http://127.0.0.1:48631/?song=chopin&edition=trill) 或 [第 32 小节](http://127.0.0.1:48631/?song=chopin&edition=run)，点「原片对照」。先执行 `Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'`、`node handoff.cjs`、`node gesturecheck.cjs`。应见 210 个资源、Gesture OK。`node handoff.cjs --test` 通过 11/11，Small Happiness 基准通过。重复生成的谱面与帧表逐字节一致。
- 详见 [CHOPIN-HANDOFF.md](CHOPIN-HANDOFF.md) 顶部。BV1hF4m1A7Hi 五段、159 次亮键。用 chopin_frames.py 读帧生成 chopin-frames.json 和 13 个本机帧表图片，chopin_gestures.py 区分原片起止、参考指法和录音踏板。保留原声时钟、两次 G5 间的离键、转腕以及全谱版独立时值。上方指示灯比声音早约 0.23 秒，只适用此版。未拍到脚，禁止把推断当成实拍。
- 48631 由计划任务 FretGlass Service 启动 server.cjs，页面加载 player.portable.js。没有响应时运行 `Start-ScheduledTask -TaskName 'FretGlass Service'`。帧图 404 先核对监听进程、目录及白名单。修改前端后运行 `node build.cjs`。勿提交 .local-work、媒体、日志、player.js。下一步如有同版脚部视频或 MIDI CC64，才可把估算升级为实测。

## 2026-12-29 · 肖邦第 7 小节和后半段教学
- 项目 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`，从 aa66ada 接续。直接打开 [第 7 小节单练](http://127.0.0.1:48631/?song=chopin&edition=trill)，点「听第 7 小节合手」，再试 [第 32 小节报数](http://127.0.0.1:48631/?song=chopin&edition=run)。详见 [CHOPIN-HANDOFF.md](CHOPIN-HANDOFF.md) 的 23 音对照、九段索引和复现命令。
- 先运行 `Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'`、`node handoff.cjs`、`node classicalcheck.cjs`。九段教学初次验收 10/10。本轮新增手型专项，当前以顶部为准。手别分离有残响，指法是建议。不要把单手示范、原录音和 34 小节采样版拼在一起。
- 同版音轨 `.local-work/chopin/source.m4a`。chopin_score.py 仅在变奏第 7 小节缩小跨手吸附范围，保留 45 ms 的两个音。chopin_lessons.py 生成 chopin-lessons.json。九段 24 步，4 段右手加 5 段合手。服务从清单初始化音频白名单，改段名需重启 FretGlass Service。页面读 player.portable.js，改完运行 `node build.cjs`。禁传录音、分轨及缓存。

## 2026-12-29 · 《夜曲》《月光》已接入，《加州旅馆》五处已校订
- 目录 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`，吉他基线 4de90fc。先看本节，再读 [CHOPIN-HANDOFF.md](CHOPIN-HANDOFF.md)。[肖邦原声](http://127.0.0.1:48631/?song=chopin) · [变奏](http://127.0.0.1:48631/?song=chopin&edition=variation) · [肖邦全曲](http://127.0.0.1:48631/?song=chopin&edition=score) · [月光第一乐章](http://127.0.0.1:48631/?song=moonlight) · [吉他第 7 小节](http://127.0.0.1:48631/?song=hotel&bar=7)。
- 先执行 `Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'` 和 `node handoff.cjs`。应显示入口与磁盘一致、197 个文件可读、10 组 OK。无监听时运行 `Start-ScheduledTask -TaskName 'FretGlass Service'`。有 404 先查 48631 的 node 进程和 server.cjs 音频白名单。服务实际读 player.portable.js。勿提交音频、缓存或内嵌本地音频的 player.js。
- classical.js 负责谱源、分段、声部和节拍，piano.js 处理调号、三连符、附点和华彩分页。采样计时在 sampler.js。生成谱的命令和许可在 CHOPIN-HANDOFF.md。前两个原声片段分别对应 1–4、5–8 小节，均含后接落点。全谱为钢琴采样。月光 24 个共享音在合奏只弹一次，单练时按声部时值。
- 现有验收包括 `node classicalcheck.cjs`、`node handoff.cjs --test` 10/10 与 `python -X utf8 skills/fretglass/scripts/run.py golden --brief`。改 JS 或谱先运行 `node build.cjs`。上次中断位置见 .local-work/handoff-checks.json 的 current。保留 Small Happiness 基准与吉他固定指板。
- 吉他 22.4 秒 744 Hz 短余响仍不确定，不加一拨。半速网页复听在 .local-work/hotel/recheck-front/clip{1..4}-{0,1}.webm。仅剩 10 个闷音的参考弦品。未实测外部 MIDI 硬件或真机 iPad。

## 2026-12-29 · 《加州旅馆》视频单吉他版已上线

- 真实目录 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`，首版视频谱 c5468ba，之后的时间、曲线细调以当前 `hotel-video.json` 为准。默认入口 [主奏](http://127.0.0.1:48631/?song=hotel)，直达 [第 11 小节](http://127.0.0.1:48631/?song=hotel&bar=11)。点击曲名固定进入视频版，[旧版](http://127.0.0.1:48631/?song=hotel&version=studio) 单独回归。以下 12 月 27 日旧版双吉他和弱起推断不适用于视频版。
- 首先执行以下命令。入口与磁盘一致、99 个本地资源可读及 hotelvideocheck OK 为成功。已实际跑过全套 10/10。改代码后先 `node build.cjs` 再 `node handoff.cjs --test`。服务读 `player.portable.js`，打包文件要一起提交。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
git status -sb
node handoff.cjs
node hotelvideocheck.cjs
```

- [视频来源](https://www.bilibili.com/video/BV1Bw4m1k7N5/) · 本地 `.local-work/hotel/BV1Bw4m1k7N5.mp4`，1920×1080 / 30 fps / 137.485 秒。按 1 把主奏记录，含同琴双音。74 BPM，1 = D，B 小调，伴奏和弦推测。前 24 小节 214 条事件、213 个时点，含 10 次闷音。整段 42 小节 418 条、413 个时点，79 条推弦或揉弦曲线、23 条滑弦曲线，有重合。首小节三拍休止，默认从 4.625 秒接近第一音，点小节或循环保留整小节。横坐标固定，不恢复模拟手。
- `solo.js`、`hotel.js`、`score.js` 切入口和时轴。每音 t/e 为视频绝对秒，s=1 为高音弦，f 是起品，m 是未推弦音高。bend 与 slide 均是 [音内进度, 半音偏移]，相加得到听感音高，只有 slide 改品。动作和 TAB 在 bends.js / study.js / fretboard.js，音频在 clock.js / midiout.js。闷音 dead 不定音。新分轨由 server.cjs 仅开放 .local-work/hotel/bv-solo.mp3。服务异常查 48631 监听进程命令和任务 `FretGlass Service` 的工作目录。没有监听时执行 `Start-ScheduledTask -TaskName 'FretGlass Service'`。若重启后音轨仍为 404，检查旧 node 子进程是否仍占端口。
- 下次听辨先看 PROGRESS.md 的 15 个候选。先用原视频或 bv.wav、bvguitar.wav 核对，禁止把按谱筛选的录音当作独立验证证据。小节 2 检查 2 弦 12 品推高三个半音，10 检查双音，11 检查一次拨弦推揉回落转滑，19 检查上滑到 15 品再揉，20 检查连续拨弦推力递减。分轨和谱音在网页里实际半速录出试听过，未验证外接 MIDI 硬件。移动端实机仍需单独验听。
- 谱面改动后，在仓库目录执行下方第二行重建本地主奏。仅在同版视频缺失时使用第一行。需要强制重做分轨时给第二行追加 `--refresh`。本地音频环境需含 demucs、torch、numpy、scipy、soundfile 和 FFmpeg，模型缓存 .local-work/torch。不要提交音视频、设备信息、缓存或浏览器资料。

```powershell
yt-dlp --no-playlist --no-progress --socket-timeout 12 --retries 2 -f 'bv*+ba/b' --merge-output-format mp4 -o '.local-work/hotel/BV1Bw4m1k7N5.%(ext)s' 'https://www.bilibili.com/video/BV1Bw4m1k7N5/'
.\.local-work\audio\Scripts\python.exe -B -X utf8 hotel_video_audio.py
node build.cjs
node handoff.cjs --test
```

## 2026-12-27 · 用户反馈多处音和细节不准 · 重新听辨中（接手推进）
- 最新复核：原弱起记录已存在，但入口与跳转最早只能到 1.07 秒。修正为 0.30 秒，保持鼓点小节线。第 30 小节双滑音修正起点和各自到达时刻，第 32 小节修正下声部滑音起点。执行 node build.cjs 后 node hotelcheck.cjs 已过。自动补音仍须逐句辨别伴奏串音和重复起音。
- 380b3ee 已同步远端。浏览器回归只证明按谱播放。新发现 v2 把网络谱音型套在这版录音上，且第一音从 1.265 秒开始，漏了约 0.2–1.265 秒的滑入和上行。分 1–8、9–16、17–24、25–33 四段对 hotel-lead.mp3 左右声道基频与倍频，保留 v2。检查 `.\.local-work\audio\Scripts\python.exe -B -X utf8 .local-work/hotel/peaks.py .21 1.32 .045`。
- **[已完成 · 接手后] 开头弱起已补**（hotel.js overlay push 块前 4 行，全部 review:true）：peaks 证据 0.30–0.50 从 MIDI 61（2弦2品）上滑（61.0→63.2→65.2 逐帧递增，曲线 [[0,0],[0.8,3],[1,5]]），0.50–0.62 落 F♯5（66/2弦7），0.62–1.02 A4（69/2弦10，泛音列 81/88/93/97 全吻合），1.02–1.265 B4（71/2弦12）尾段上滑 +3 进入已有首音 74。2弦 2→7→10→12→15 连贯上行；0.15–0.30 为滑入擦弦噪声，不记谱。探针 `window.__hotelOpen()` 返回开头行数组。hotelcheck 386 行全绿，handoff --test 8/8。
- **待复核三项已核**：① 53.197/53.205——peaks 53.08–53.90 证实左右声道同时发声（L=74 基频+66 泛音列，R=83 已推到位强峰），8ms 差是同拨不是两次起音，维持「留后组单手势」处理；② 59.50 高音——前任已补 F♯5（78/1弦14，t 59.50–60.03），本次 peaks 59.2–60.15 复核证实（59.575–60.0 稳定 78.3 基频+90/97/102 泛音），无重复；③ 33 小节淡出——peaks 107.0–108.2 显示 107.4 后幅度 25→6→2 自然衰减，谱面止于 107.369 合理，不改。
- **[已完成 · 全量缺口填补] 1–24 小节自动审计 + 79 行补全**（用户实测「音都不全」后执行）：流水线 `.local-work/hotel/verify_flags.py`——起音检测（显著性跳变 >0.10，35ms 步进）→ 奇次泛音显著性模板（ears.py 调校参数）→ 八度鬼影消歧（p vs p±12 取 argmax）→ 弯音感知覆盖判定（谱音的最大弯音落点内不算缺失）→ 声道归属。118 个原始疑点收敛为 108 事件 → 79 行（同音 0.38s 内重触发聚类；voice: 高音=0 主奏、低音=1 和声 kind；全部 review:true）。抽查验证过 64/66/77/73/57/58（peaks 泛音列吻合）。**流程教训**：verify 必须跑在「未插入新增行」的基线 dump 上，否则新行覆盖自己的事件导致漏检；dump 探针必须含 bend 字段，否则弯音落点全误报。
- **仍待做**：残余 ~61 个 audit 疑点多为宽容差误报/揉弦重触发，如用户仍觉缺音可按小节定点核查；实体 MIDI 双通道/弯音范围确认（需用户实机）。
## 2026-12-27 · 加州旅馆尾奏 · 旧版检查点
- 项目 `D:\项目库\1. Tool\FretGlass`，分支 `wip/red-swan-movable-do`。从 7ffdbd0 接手，保留当时未提交的 score.js 停音逻辑。数据 306af7b，演奏与验收 25ca0dd。项目下方章节均为历史，旧的固定网格、285 行、只取高声部等结论不适用于现版。
- 先在 PowerShell 执行 `Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'`、`node handoff.cjs`。入口 http://127.0.0.1:48631/?song=hotel ，服务停了用 `Start-ScheduledTask -TaskName 'FretGlass Service'`。修改源码后先 `node build.cjs`。服务把 /player.js 映射到 player.portable.js，文件不一致先查端口、运行目录和版本。禁止提交本地 player.js、音源、缓存和录音。
- 复现 · 选双吉他 25–33 → 只听和声 → 0.5× 慢练 → 循环本小节。25 开头 2 弦 15 品（♭3），换主奏为 1 弦 14 品（5），双声部同时。26 小节 83.86 秒第一、二弦分别滑到 18、19 品。分听用谱音，原声和吉他分轨都保留两把琴。截图只在本机 .local-work/hotel/duet-26.png。
- 数据 · 录音切点 258.800 秒，hotel-lead.mp3 对 given_(Guitar)_htdemucs_6s.wav 在 0、30、85 秒三窗互相关一致。不要套 source_ 另一版。鼓和低音定位第 10/18/31/32 小节约 30.22/56.18/98.35/101.58 秒，第 32 小节 F♯。局部慢听过第 10、18、31 小节与双声部开头。第 18 小节 56.18–59.25 是 A♯4 长音，倍频不另起音。
- 生成 · `.\.local-work\audio\Scripts\python.exe -B -X utf8 hotel_review.py` 用现有 hotel-lead.mp3 和 hotel-lead.json 生成 hotel-review.json，重复运行字节相同。手校 33 个小节，双声部按十六分网格 ±45 ms 吸附起音，首拍对齐，尾段 107 对，108.2 秒。25–33 含根据双声道估计的练习编配。保留 v2。hotel.js 读取 v2 前 24 小节并覆盖 10–11、17–19 局部，solo.js 接入，study.js 和 clock.js 共用帧与声部筛选，midiout.js 以双通道及 ±2 半音弯音分段近似。
- 已验 · `node hotelcheck.cjs` 382 条 / 271 组 / 46 条含弯音，检查网页实际音高、时值、指板、时钟、三个音源半速循环、回钢琴。最终 `node handoff.cjs --test` 62 项可读，8/8 通过，另跑 keycheck、learncheck、coursecheck、pianocheck 和 golden --brief 均通过。MIDI 无实机，midicheck 用模拟输出。宽度 390/820/1180/1440 已用浏览器模拟。
- 待复核 · 53.197 和 53.205 两组只差 8 ms，暂留后组作推弦候选，另查 59.50 高音和 33 小节淡出。运行 `.\.local-work\audio\Scripts\python.exe -B -X utf8 .local-work/hotel/peaks.py 53.08 53.90 .07` 看左右频峰，再慢听，别按倍频重复拨弦。若无本地脚本，直接用吉他分轨慢放。实体 MIDI 仍需确认双通道接收、弯音范围和断点停音。不要把回归通过当成原版逐音认证。

## 2026-12-27 18:40 · Salamander 钢琴采样音色
- **采样升级完成**：用户要求「不要机械电声、找好采样」。新音源 **Salamander Grand Piano**（Alexander Holm，CC-BY，Tone.js 官方音频库的 48kHz 转档），30 个采样每小三度一音（A0–C8），原始 mp3 共 2MB。生成 `piano-pro-bank.json`（2.56MB，项目根，已入库；采样 CC-BY 非版权录音，来源 Tone.js/audio repo）。
- **懒加载**：sampler.js 后台 `fetch('piano-pro-bank.json')` → 每个 zone 在**首次播放到该音区时** `ctx.decodeAudioData`（注意：decode 会重采样到 AudioContext 采样率，探针别用 sampleRate 区分，用 `buffer._pro` 标记），解码完成自动切换；解码期间与 fetch 失败时用 SONiVOX 兜底。`window.__pianoPro()={zones,decoded}` 探针。
- **播放包络**：Salamander 采样自带自然衰减与制音尾音，pro 分支不再叠加 SONiVOX 的指数衰减，改恒定 gain（.42×vel）+ 音符结束 0.12s 淡出；stopAt 上限为采样实际长度。
- **谱音对照归属（用户明确）**：谱音对照/数字音固定在电脑播（采样），mini键盘是叠加项不默认接管。
- server.cjs 白名单加 `piano-pro-bank.json`。新增 procheck 回归（fetch→播放触发解码→hook AudioBufferSourceNode 断言 `buffer._pro` 命中≥3；实测 10/12 命中、2 个为解码瞬间兜底）。keycheck 的 C 调 +2 半音断言改「重试 3 轮取最优、400ms 捕获窗、≥1 对 rate 比值=2^(2/12)」。
- 回归 12 项全绿（pro/midi/key/first/band/forest/course/notation/piano/learn/hotel/ipad）。

## 接力留档 · 2026-12-27 18:20 · mini键盘（MIDI 输出）+ 钢琴合成音走采样
- **mini键盘**：导航栏新按钮（`#midiOut`，在 mix 下拉右侧）。点击请求 Web MIDI（`navigator.requestMIDIAccess({sysex:false})`），自动挑键盘类输出端口（KB_RE 避开 Steinberg/UR22C 等声卡），打开后**合成谱音在电脑音源照常播放的同时叠加发一份到键盘**（双输出，不抢电脑声音）——谱音对照/数字音/C 调/吉他 solo/声部示范全部生效。note-on `[0x90,ch,n,vel]` / note-off `[0x80,ch,n,0]`，send() 带 performance 时间戳预排；弯音/滑弦用 pitch bend 14 位近似（假定键盘 ±2 半音，GM 默认），note-off 时回中。stop/jump 的 `mute()` 会发 CC120+CC123 全音符关。设备断开自动切回。实机验证：「Digital Keyboard-1」已连通（预写 Chrome Preferences 的 midi 授权例外绕过自动化弹窗），10s 播放发出 30 条消息。探针 `window.__fretMidi()={on,port,sent}`。
- **钢琴合成音全部改走采样钢琴**：clock.js `sound()` 里 `piano&&zones` 命中即 `sampledPiano`（SONiVOX Piano 1），谱音对照/数字音不再用正弦电声（用户反馈「闷、机械」）。振荡器只留给吉他（red/hotel 弯音）和 zone 外兜底。**注意**：数字音现在是 AudioBufferSourceNode，回归探针要钩 buffer start 且按 `loop===true` 过滤（keycheck 的 C 调 +2 半音断言用「至少 2 对 rate 比值=2^(2/12)」，因跨 zone 边界的音比值不同）。
- **音色升级待办**：用户要求更好听的钢琴采样（现 bank 仅 24KB）。计划：Salamander Grand Piano（CC-BY）SF2 → 仿 bank.cjs 提取（每 2-3 半音一 zone、1-2 力度层、22.05kHz 单声道）重建 piano-bank.json，控制体积 ≤4MB。谱音对照仍固定电脑播放（用户明确：mini键盘是叠加项，不默认接管）。
- 回归：新增 midicheck（mock MIDIAccess 验证字节/时间戳/CC123/bend/MIDI 时本地照常）；keycheck/forestcheck 探针更新；11 项全绿（midi/key/first/band/forest/course/notation/piano/learn/hotel/ipad）。

## 接力留档 · 2026-12-27 16:55 · Lilac「谱音对照」命名对齐
- 用户问 Lilac 为什么没有「谱音对照」。事实：**Lilac 一直有谱也有此功能**——谱来自 `.local-work/lilac/analysis.json`（钢琴双谱表 pack.notes，MIDI 初稿）+ 编配示范声部；功能是分轨下拉 `#layer` 的最后一项，旧名「钢琴谱音」（value=score），且 Lilac 模式下导航上的 `#mix`（原声/谱音对照/…）被隐藏（`ui.mix.hidden=true`，band.js），所以用户在 Small Happiness 养成的「谱音对照」心智对不上。
- 改动：`#layer` 选项重排为 mix(原声合奏)/**score(谱音对照)**/piano/other/guitar（value 不变，路由全按 value，零行为变化）；strings.js 两处 `options[4].text` 同步为 `options[1]`（strResetTabs 恢复「谱音对照」、声部模式显示「本声部谱音」）；band.js 载入 status 增加「分轨选『谱音对照』可听合成谱音」提示。
- 语义与录音曲目一致：mix/layer 第 1 项=原声，第 2 项=只听合成谱音（backing 暂停、sampledPiano 出声），来回切换即「对照」。bandcheck 固化断言（第 2 项 label/value），7 项回归（band/first/forest/course/key/ipad/hotel）全绿。

## 接力留档 · 2026-12-27 16:40 · C 调练习数字音 + 分手试听移位
- **C 调练习改为真数字音**：录音类曲目（森林小屋/First Love/Small Happiness）在 C 调练习下 mix 第 1 项从「C 调录音」变为「**数字音 · C 调**」（振荡器按移调后谱面直接合成，不播降调录音）；原「C 调录音」保留为 mix **第 4 项**（仅 C 调练习时可见）。`original()` 相应改动（solo.js）：mix0 仅在非 inC 时算原声，mix3 视为原声。切调时 `switchKey` 会按当前 mix 重载 backing。
- **数字音延音**：clock.js `sound()` 非 red/hotel 的振荡器包络从「整音指数衰减到 .001」改为「保持音量到音符时长的最后 ≤90ms 再快速释放」——数字音现在有延音。red/hotel 的既有包络未动（red 新增 hotel 共用同一吉他衰减分支）。
- **分手试听移到进度条旁（含 PC）**：main.js 把 `#listenHands`（听双手/只听左手/只听右手）移到 seek 组之后的逻辑从 coarseTouch-only 改为**全端**；±3s 按钮和换行符仍只在触屏。stage.css 的 listenHands 按钮配色选择器去掉 #keyTools 前缀。吉他模式下 setup() 强制隐藏 listenHands（score.js）。ipadcheck 的 PC 断言同步改为「listenInNav 且不在 keyTools」。
- **回归更新**：keycheck（C 调 mix0 断言数字音调度、C 录音改 mix3）、forestcheck（init 监视 OscillatorNode，C 调 mix0 断言 freq>5 后再切 mix3 听 C 录音）、ipadcheck。10 项回归（ipad/key/first/band/forest/course/notation/piano/learn/hotel）全绿。
- 注意：`#cameras` 里的 双手/左手/右手 是 3D 视角按钮（#both/#left/#right），与分手试听 #listenHands 无关，位置未动。

## 接力留档 · 2026-12-27 16:10 · Hotel California solo v2 谱面对齐重建
- **v2 已上线**：`hotel-lead.json` 从 193 行单声部自动转写重建为 **285 行谱面对齐版**。方法：网上基准谱 Ultimate Guitar《Hotel California Solo Tab》(tabs-94065，含 First/Second/Third solo + Outro 四段 × 8 小节，带推弦/揉弦/勾弦/滑弦记号) 作为音高与奏法真值；音频 CQT 起音只用于定拍（solo 段 DP 对齐，尾奏段均匀八分网格 + ±0.12s 吸附）；推弦/揉弦曲线优先用真实 CQT 轨迹（raw4.json），无证据时用模板曲线。
- **结构判定（证据：.local-work/hotel/solo5.py 双声部逐小节 dump）**：bar1–8=First solo（Felder）、bar9–16=Second solo（Walsh）、bar17–24=Third solo、bar25–32=Outro 和声主题、bar33=主题第 5 循环开头（107.3s 截断）。bar26 检出 e18（82）证实 9s18~~ 滑弦，bar32 检出 e14 证实 Em 第 2 变格（和弦条第 8 格标注 F# 是网格误检，实际主题循环为 Bm F# A E G D Em Em，音频里无独立 F# 小节）。
- **奏法覆盖（hotelcheck 断言）**：13 种 kind——全音推弦 18+、全音推放 5、半音推弦/放、微推弦（1/4 弯）、揉弦 6、上滑/下滑/上滑接揉弦/下滑接揉弦、勾弦 40、槌弦 5、和声 45（双吉他下层声部，如尾奏主题 e14p10+2弦12）。bend 曲线 43 条。弦号约定与人用一致（1=一弦），`bar` 字段=真实小节号 1–33；score.js ui.pos 对 hotel 改显示「小节」。
- **修订流程**：改 `.local-work/hotel/build_tab.py`（小节模板表 SECT：每小节一个 E(s,f,tech,pos,low) 事件列表，s 从 0 起 0=一弦，tech: b2/b3/b1/b05/b025/vib/p/h/s18/sldn…，low=(s,f) 同时和声）→ `.local-work\audio\Scripts\python.exe .local-work/hotel/build_tab.py`（读 raw4.json 定拍）→ `node build.cjs` → `node hotelcheck.cjs`。逐小节对齐质量看脚本 stdout 报告（tpl/det/matched/pitchmis）。
- **已知残留**：bar18（Third solo F#7，谱面仅 B11 长揉弦一处）音频检出与其不符（78/82/81），可能该小节实为过渡句，模板待听辨修订；bar10（Second solo F#7）模板不确定，仅 4 事件；尾奏第 31 小节 Em 滚奏三连音（e7+2弦8+3弦9）错落间隔是估计值；部分 unmatched 事件时间为插值。这些小节若听辨有出入，改 SECT 表即可。
- 回归：hotelcheck 285 行/33 组/43 曲线全绿 + first/band/forest/course/key/notation/piano/learn 全部通过。音频 hotel.mp3 / hotel-lead.mp3 未动。

## 当前接力 · 2026-12-27 15:20 · 从 2b7cc0e 继续
分支 wip/red-swan-movable-do，服务 http://127.0.0.1:48631/。回归基线：forestcheck / firstcheck / bandcheck / coursecheck / keycheck / notationcheck / pianocheck / learncheck 全绿。
1. **[已完成 15:15]　森林小屋 25/47/62 小节逐音复核**。证据表 `.local-work/forest-audit.csv` + 探针 `.local-work/forest-probe2.py`/`probe3.py`（piano 干声与 backing 分轨 CQT 显著度）。结论与改动（全部改在 `forest_score.py` 编配表，未手改 JSON，`forest.json` 由脚本重建，分轨 `forest_audio.py --hands` 全量重建）：
   - 25 小节：slot2 `56.62/65.68.77`→`56.62.65.68/77`（dual 证据 65/68 左手）；slot3 `46/74`→`46.58/74`（钢琴干声 58=0.61，backing 低音 46=1.0 保留）；slot5 `…/70.74.80`→`…/70.82`（干声 82=1.0 vel91，74=0.18/80 不可证删除）；新增装饰 53.745:'71.74'（dual + 起音检测双证）。
   - 47 小节：**不改**。借用低音 44@99.227（backing 1.0）、60@99.587（backing 0.92）核验成立；75@99.587 钢琴干声 0.96 实为真实音（transcription 漏检）；高音 91/93/102 为弱闪音，超出双手 ≤12 半音编配约束，不做，证据已存 CSV。
   - 62 小节：roll 主干全对；补两处 dual 实证的小重触 132.156:'70'、132.865:'73'（132.383 双重复触太密，按演奏减化略去）。
2. **[已完成]　肖邦 Op.9 No.2** 参考首页及 CHOPIN-HANDOFF.md。
3. 每阶段更新本节与 PROGRESS.md。不要上传原音频、视频、日志、模型。

## 历史接力 · 2026-12-27 14:55 · 从 16d2c79 继续（已被 15:20 节覆盖，留档）
先在 PowerShell 运行 `Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'` 和 `node handoff.cjs`。分支 wip/red-swan-movable-do，原服务 http://127.0.0.1:48631/?song=forest 。已核入口与 59 份文件，5/5 仅指上一版。
1. **现在做**　《森林小屋》25、47、62 小节按 .local-work/forest/mix.wav 原声放慢与钢琴、去人声分轨逐音比较。时间范围 52.091–54.231、99.227–101.385、131.668–133.406 秒。检查漏音、错音、起止和两手按键，含前后连接。保留旧谱 git show 16d2c79:forest.json。先写证据再动 forest_score.py，禁止只改单独 JSON。音高或时间有变重建全部分手，只有分手变才用 --reassign。最后核实际网页动作和波形。
2. **新任务起步**　https://www.bilibili.com/video/BV1hF4m1A7Hi/ 肖邦降 E 大调夜曲。先核演奏版本和作品号、查同版本乐谱，保留本地素材与时间映射，先做开头。复用本地 dual → preflight → 原调与首调键盘验收。禁止套别曲时间、把参考谱说成视频原奏。
3. 当前只做了基线检查，以上两项均未验。每个阶段立即更新本节、PROGRESS.md。不要上传原音频、视频、日志、模型。

## 2026-12-27 · 接力第一屏
在 Windows PowerShell 执行下列 4 行。先看磁盘和当前服务，别覆盖别人的未提交修改。

~~~powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
git status -sb
git log -3 --oneline
node handoff.cjs
~~~

分支 wip/red-swan-movable-do，基线 4075fb2 → 24b4e45 → a5d070f（森林小屋，已核对公开远端）。固定入口 http://127.0.0.1:48631/ 。离线才运行 `Start-ScheduledTask -TaskName 'FretGlass Service'`。修改播放器源文件后执行 node build.cjs，服务 /player.js 返回 player.portable.js。只改 JS/CSS 刷新即生效。server.cjs 音频白名单变更才需重启原计划任务，先确认工作目录与进程。保持同一端口与 iPad 入口。

**已验证 · 14:48**　已重启并逐字节比对播放器、页面、样式，森林小屋 20 个音轨均返回 206，真实浏览器三首曲子已过。ipadcheck、golden --brief、learncheck、guitarcheck 均通过。node handoff.cjs --test 已通过 5/5，逐项记录在 .local-work/handoff-checks.json。node handoff.cjs 只读入口、59 个文件和上次测试状态。若 current 非空且上次进程已不在，先执行 node 对应名字.cjs，再进行整套验证。不要重新下载、转写或刷新基准。

### 接力时可以整段复制
> 进入 D:\项目库\1. Tool\FretGlass，先读 HANDOFF.md 第一屏和 PROGRESS.md 顶部，执行 node handoff.cjs，确认当前分支、运行网页和磁盘一致。只改本次需求。先写明可观察的预期，再检查实际发声音源、亮键及时间。改 JS 后 node build.cjs，单跑下表对应的测试，通过后再用 node handoff.cjs --test。每个阶段立即把文件、已通过命令、没验的部分和下一步写回第一屏，界面改动同步 DESIGN-SYSTEM.md。禁止修改既有端口、上传音频或用重置清除未提交代码。

### 如果只剩十分钟
1. 三首均可用，不用重做。若没有更新的用户指令，优先在 ?song=forest 选择「对比段」，0.5× 复听第 25 小节 53.515 秒左手接 A♭3 与 D4，第 47 小节 101.045 秒左手接 C4。第 62 小节 131.668 秒保留自低向高的滚奏，先记录问题，别按均匀拍子覆盖尾奏。
2. 无声音先查实际音轨返回 206、非静音波形和播放器音源，相邻键没亮再查谱的时间与分手。按钮文案和进度条不会证明音源正确。网页代码与磁盘不一致先核服务工作目录、构建和响应，勿新开端口。
3. 提交前确认 git diff --cached --name-only，公开仓库只收项目代码、谱面、项目文档和不含音频的便携包。新提交只推当前分支，核对远端提交号。

| 打开 | 先跑 | 通过信号与改动位置 |
|---|---|---|
| [?song=lilac&part=strings](http://127.0.0.1:48631/?song=lilac&part=strings) | node bandcheck.cjs | strings tab OK 67 168。第 1 秒 45/73/76，第 5 秒 43/73，第 7.87 秒只余 43。吉他切回弦乐实际播放 other.mp3。strings.js + band.js + clock.js 只读 lilac-layers.json，禁回退旧 109 音版。 |
| [?song=lilac&part=guitar](http://127.0.0.1:48631/?song=lilac&part=guitar) | 同上 | 3 个低音弱候选，乐器待确认。303 音只用于编配示范。切手动分轨不报错，原调独立试听，回钢琴恢复分手与调性。 |
| [?song=first](http://127.0.0.1:48631/?song=first) | node firstcheck.cjs | 1222 音、94 节，195.177 秒 F♯ 转 G。第 72 小节 193.51 秒 B3 归右手，音高起止不变。改 first_build.py 的分手还得重做左右手音频。 |
| [?song=forest](http://127.0.0.1:48631/?song=forest) | node forestcheck.cjs | 68 节 10 段，D♭ 五个降号、C 降 1 半音，第 5–12 节循环 9.264–26.424 秒，四种主音轨和两手实际波形。forest.js 负责曲目与教学，piano.js 排版，solo.js / tonality.js 路由。 |

**重建只在必要时做**　项目根目录使用 `$py='.\.local-work\audio\Scripts\python.exe'`。工作素材只在本机，GitHub 无原音频与模型。缺少 .local-work 时先找原机器备份，不能用静音文件冒充通过。
- 森林小屋 · BV1rm421W7jp 的原混音 mix.wav 和去人声 backing.wav 在 .local-work/forest，44.1kHz 双声道，153.173 秒，首音 0.690。运行 `& $py forest_grid.py` → `& $py forest_score.py` → `& $py forest_audio.py` → node build.cjs。只改分手可用 `& $py forest_audio.py --reassign`。若缓存目录不同可加 --practice 指向同一钢琴分轨生成的 practice.json。forest-map.json 为小节/章节，forest.json 为 1093 个键，104 个 adapted 标明伴奏编配。第 25、47 节中声部左手接，第 62 节保留滚奏。
- First Love · 分手改后执行 `& $py split_hands.py .local-work/first/piano.mp3 first.json .local-work/hands/first 6 --mods "0:6,195.177:5"`，再在同一命令后加 --clean。若音高也改需复核高低分轨。Lilac 重新整理提取结果用 `& $py layer_assets.py`，两个输入为 .local-work/lilac 里的 string-notes.json 与 guitar-notes.json。
- **接力纪律**　每完成一步、变更路线或长任务开始前，立即更新本节、PROGRESS.md 和相应的 DESIGN-SYSTEM.md，写清哪里没验、可复制的下一条命令和通过条件。不要提交 .local-work、录音、缓存、账号、player.js、player.web.js。保留 player.portable.js。下方历史若有冲突以本节和实际测试为准。

## 2026-12-27 · First Love 弹唱上线 + Lilac 独立声部键盘（先读这节）

- 工作目录 D:\项目库\1. Tool\FretGlass，分支 wip/red-swan-movable-do，已推送 GitHub Chris-zidi/FretGlass。服务照旧 http://127.0.0.1:48631/。回归基线：firstcheck / bandcheck / coursecheck / keycheck / notationcheck / pianocheck / learncheck 全部通过（改任何共享文件后至少跑 firstcheck+bandcheck）。
- **First Love 弹唱**（入口 `#firstSong` 按钮或 `?song=first`）：`first.json` 1222 音 / 94 小节 / 90 bpm（BEAT=0.6665、BAR1=3.2246），数据源是 B 站 BV1iAyfzHEpy 视频的逐帧琴键高亮识别（非音频转写）；和弦 131 段与歌词 32 句取自视频画面 OCR + 人工核对（`first-chords.json` / `first-lyrics.json`）；调性 F♯→G（`MOD_AT≈195.18s`，`tonality.js` keyModules 分段）。音频三件套在 `.local-work/first/`（原声 piano.mp3、分段移调 piano-c.mp3）与 `.local-work/hands/first/`（16 个分轨，`split_hands.py --mods "0:6,195.177:5"` 生成），全部不入库；重建脚本 `first_keys.py`→`first_video.py`→`first_build.py`→`first_audio.py`（已入库）。`build.cjs` 的 stems 循环只含 small/lilac，first 分轨走 server 静态路径，不要改回去。
- **First Love 谱面规范**：`piano.js` `staffPitch()` 按调性拼写升号（F♯ 大调写 6 个升号、导音写 E♯、`firstSignature()` 管调号列位置）；`first_build.py` `practice_hands()` 只对超限和弦（>5 音/手或跨度>14 半音）做双手拆分，切分点最小化最大跨度并偏好八度。改这两个函数必须重跑 `firstcheck.cjs`（含像素级断言：调号 y 坐标、指示环落点 [130,135,192,212]）。
- **Lilac 独立声部键盘**（band 区新增三个 tab：钢琴谱 / 弦乐键盘 / 吉他键盘）：实现全在 `strings.js`（`strShow('strings'|'guitar'|'piano')`、下落谱 `#partRoll` canvas、声部键盘 `#partKeys`、听辨提示 `#partLessons`、`loopPart()`、`strCaption()`）；数据 `lilac-layers.json`（已入库，esbuild 打包）＝ strings.tips 5 条 + guitar.tips 3 条（原轨弱候选，仅 3 音）+ arrangement.notes 303 音（编配示范）。吉他 tab 默认下落谱视图、原轨候选自动切 `#layer=guitar`、编配示范切 `#layer=score`（只听合成声部）；弦乐 tab 默认五线谱（`#stringsStaff`），`#partSwitch` 切下落谱。clock.js 在 `strOpen` 时调度 `strNotes()`（strings.json 无平铺 notes，strShow 时从 bars 摊平），不要改回 `strPack.notes`。score.js tick 里 `strOpen` 时用 `strTick()` 替代 3D 键盘渲染。回归断言在 `bandcheck.cjs`（tab 切换/layer 联动/提示跳转/loopPart）。
- 铁律不变：改前先 git 提交/打标签；`player.js`、`player.web.js`、`.local-work/`、`__pycache__` 永不提交（`player.portable.js` 要提交）；合并源文件后 `node build.cjs` 并核对 /player.js 与 portable 字节一致。接力提示词（含验收步骤、已知限制）在工作区 `给朋友的提示词-FirstLove弹唱接力.md`，内容仍有效。


## 2026-12-27 · 两边共用同一个站点，先读这里

- 工作目录 D:\项目库\1. Tool\FretGlass，分支 wip/red-swan-movable-do（旧记录里的 codex/fretglass 已并入）。钢琴 http://127.0.0.1:48631/ 与吉他 http://127.0.0.1:48631/?song=red 由同一个 server.cjs 提供。计划任务 FretGlass Service 登录时启动。在线直接刷新，离线查任务状态再 Start-ScheduledTask -TaskName 'FretGlass Service'。不要另开端口或杀掉对方的服务。
- 并行修改先 git status -sb 和 git log -5 --oneline。保留钢琴音名字号、同响竖排、切分手试听不改视角、触屏布局和服务入口。吉他只用固定指板和 TAB。main.js、index.html、score.js、clock.js、solo.js 是共享文件，要逐段合并。严禁拿旧播放器覆盖新包。合并源文件后运行 node build.cjs，核对网页 /player.js 和 player.portable.js 字节一致。不要提交含音频的 player.js、player.web.js 或 .local-work。
- Red Swan 新版为“原音复核版” v4，旧 78 组在“上版 · 快段修订”。本地原 WAV 156–185 秒对应播放器 0–29 秒，快段 11.37–15.46 秒，共 38 个独立起音。校订入口 revise_run.py → lead.json。bends.js 合并推弦和滑弦的音高偏移，clock.js 调度谱音，fretboard.js、study.js 共用同一时刻。motifs.js 管四段 0.35× 慢练和模进。校订后重新生成谱、再构建。禁止给每次推弦峰值和滑音落点多拨一次。
- 先在此目录运行 python -X utf8 skills/fretglass/scripts/run.py redcheck，再运行同一命令换子命令 board、stagecheck --brief、golden --brief。播放器时钟改动需独立运行 wave，波形文件不可并发写。平板用 node ipadcheck.cjs。测试页刷新点“起手推放”，切原声与谱音对照，1 弦 16 品推至 B♭ 再回 A♭。切钢琴确认只听一手不改视角。
- 复听资料均在 .local-work/red-review。listen.wav 先是处理过的吉他分轨，再是录制的谱音，均为 0.35×。notes.csv 包含原录音秒、片段秒、弦品、奏法和疑点。先复核 12.736 同音是否再拨、14.309、14.384、14.486、14.695、14.788、15.301 的低音及滑入。原混音只能支持候选，弦品仍需近景或同版原谱。以下旧记录里的 78 组与旧循环范围不再适用于默认版。

## 2026-12-26 · 最新入口与接手顺序

- 真实目录 D:\项目库\1. Tool\FretGlass。运行中的 48631 可直接刷新，离线时在该目录运行 node server.cjs --open。默认 http://127.0.0.1:48631/ 是 Small Happiness，http://127.0.0.1:48631/?song=red 直达 Red Swan。旧记录里吉他默认启动、3D 吉他、模拟手和跟随镜头的描述已失效。
- 先读 skills/fretglass/references/guitar-board.md 和 DESIGN-SYSTEM.md 本节。换曲先查同版谱和缓存。已有 GP / MIDI 直接运行 python -X utf8 skills/fretglass/scripts/run.py board 谱路径。音视频需先 guitar 素材路径 --brief，再 board 同任务的 Practice.mid。同目录模型输出齐全时 board-midi.cjs 会另存保留 MIDI 音符及 BTC 候选标记的 Guitar.mid。预览走真实导入，用户可通过“导入谱子”使用该文件。无需逐曲重写界面。
- 当前分工是 score.js 导入和主时钟，fretting.js 规划整段把位，fretboard.js 绘制固定 SVG 并按时间移动边界，study.js 管和弦、参考指型、下一把、TAB，bends.js 管推弦。只有钢琴进入 hands.js 的模型加载。不要把 Red Swan 专属的音阶、音频、分段和推弦复制到新歌。保留钢琴 MIDI 学习、赏析、等宽小节及现有节奏栏。
- 修改播放器后 node build.cjs，确认 48631 的 /player.js 对应 player.portable.js，勿提交含本机音频的 player.js 和 player.web.js。依次用 run.py 的 board、stagecheck --brief、golden --brief 检查。时钟变更需再跑 wave。别让多个波形任务同时写同一个测试文件。下一步优先听辨 Red Swan 11.46–15.48 秒和第三、五句重叠处。需要精确选弦时使用原谱或人工校订。

下文为历史记录。

D:\项目库\1. Tool\FretGlass，桌面 FretGlass 透明琴房.lnk 由 Chrome app 打开 index.html。main.js 是 Three.js 场景，score.js 处理导入、时间轴与乐理。npm ci 后 node build.cjs 生成 player.js，保留 Hands.mid 供打包。先 node check.cjs 再打开快捷方式核对。保留本地读谱、原谱和推断区分。待做见 PROGRESS.md。

新版默认入口为 solo.js 的 openRed，依赖本地 red-swan.mp3（未纳入 Git，原 WAV 从 156 秒截 29 秒，192 kbps）。fretting.js 负责把位和连续插值。node build.cjs 后 node look.cjs 查看默认曲目，再 node check.cjs 检查导入。缺少音频可选谱音对照。
六线谱跟练版以 study.js 绘制 TAB 和把位。align.py 用 numpy 和 ffmpeg 从本地 MP3 生成 timing.json，旧时间保留在 solo.js。tone.js 为本机文件 A/B。node build.cjs 后 node look.cjs，node check.cjs。

双谱演示版 · 先读本节。目录 D:\项目库\1. Tool\FretGlass，桌面快捷方式打开 index.html。node build.cjs 后 node showcheck.cjs、node pianocheck.cjs、node check.cjs、node look.cjs。全屏自动播放，空格暂停，Esc 退出。show.js 控制视频，stage.css 控制演示，piano.js 用 alphaTab 的 Bravura 字体，clock.js 预排合成音。不要移动 node_modules 字体或本地音频。
原声 red-swan.mp3 与 lead.mp3、本地 WAV、分析中间文件未入库。用相邻 hotel-california-chord-trainer/backend/.venv/Scripts/python.exe -B trainer.py 及 trainer.py btc 生成 .local-work 的 WAV、BP 和 BTC JSON。python prepare.py 根据此录音人工选定的候选生成 lead.json 和 lead.mp3；只适用于当前录音。使用 .local-work/audio/Scripts/python.exe review.py 做 DTW 复核，node wavecheck.cjs 完成后再 python verify.py 和独立环境 plot.py。禁止用旧版 56 音测试数据核对新版。实录对比和原曲精准度要分开验收。

本轮入口标题为“情书 · 双谱”，默认 Small Happiness。先读 MODEL-TRACK.md。hands.js 使用 WebXR generic-hand 骨骼资产，bends.js 处理原谱推弦及四处建议动作，训练器只读调用。Small Happiness.mid、Small Happiness.musicxml 与 small.json 由 arrange.py 生成。不要覆盖 .local-work 原始模型输出。新 wavecheck.cjs 使用浏览器内本地拦截页和 AudioWorklet，成功后再运行 verify.py，旧录制格式不兼容。运行环境使用 node build.cjs，桌面唯一入口不变。

## 当前入口与松键验证
D:\项目库\1. Tool\FretGlass，桌面 FretGlass 透明琴房.lnk 启动 node server.cjs --open，http://127.0.0.1:48631/。结束进程后需重开。改动后 node build.cjs，再设 FRET_URL 为上述地址运行 node motioncheck.cjs。先复测 19.328 → 19.580 → 19.600 秒和回拖。arrange.py 生成 touch，motion.js 规划 up，piano.js 与 score.js 同步读取。禁止用踏板尾音驱动按键。尚待人工校对多声部。

## 小节和弦谱与声音
先读此节。node build.cjs 生成 Git 内 player.web.js 与仅本机的 player.js。后者含 .local-work/piano.mp3，切勿提交。当前旧服务读 player.js；下次桌面启动 server.cjs 将在同一 URL 读取 player.web.js 并单独提供 MP3。音频缺失时自动退到谱音。运行 node audio-smoke.cjs 测当前网址，复测第24小节。和弦在 piano.js 按小节分析。

## 分段练习
先运行 node practicecheck.cjs 测 http://127.0.0.1:48631/。score.js 的 repeatBars 与 A/B 共用起止秒数，终点取下一小节的首音。piano.js 按分页重画选区。main.js 钢琴专用 6 度视场俯视，吉他仍为 34 度。保留点按跳转和跨页选段。
show.js 统一处理普通和全屏空格键。运行 node practicecheck.cjs 回归。

## 首调、移调与手型
从此节接手。D:\项目库\1. Tool\FretGlass，node build.cjs 后在 http://127.0.0.1:48631/ 跑 node keycheck.cjs，设置 C_MAJOR=1 跑 node motioncheck.cjs。tonality.js 控制首调和切换，score.js 克隆原谱后移调，piano.js 按小节估算和声。默认 Small Happiness 1=B♭，C 调 +2 半音。build.cjs 用本地 WAV 和 ffmpeg rubberband 生成 .local-work/piano-c.mp3。严禁提交本地录音和 player.js。motion.js 规划舒展手型和投影，hands.js 处理骨骼，避让不得移动触键点。

## 等宽小节、分手试听和 BTC
先读本节。D:\项目库\1. Tool\FretGlass，http://127.0.0.1:48631/。node build.cjs 后跑 node barcheck.cjs、node keycheck.cjs、node practicecheck.cjs 和 node motioncheck.cjs。trainer_chords.py 调用相邻 hotel-california-chord-trainer/backend/.venv/Scripts/python.exe -B 执行，读取 .local-work/small.wav，生成 small-chords.json。harmony.js 仅为内置钢琴录音使用时间重叠投票，导入谱不套用。需要更新时手动重跑识别并构建。solo.js、clock.js 的 heardHand 只过滤音频；不改变指法。piano.js 同一布局计算谱面和和弦栏。

## 和声听感与暂停手势
先看 harmony.js 的 colorBars 以及 motion.js 的 restingMotion。node build.cjs 后在 http://127.0.0.1:48631/ 跑 node barcheck.cjs、node motioncheck.cjs、node keycheck.cjs，听第 15–18 小节。静止按键不可随腕移位。

## 当前交接 · Lilac
D:\项目库\1. Tool\FretGlass，node server.cjs --open，http://127.0.0.1:48631/?song=lilac 。先查 node build.cjs、node bandcheck.cjs、node coursecheck.cjs 与 skills/fretglass/scripts/run.py check、wave（用 python -X utf8 运行）。旧实例读取 player.js 内嵌本地音频，新服务读取 player.web.js 和白名单音频。不能提交 player.js、.local-work 或个人录音。
band.js 负责本曲时间锚和教学，course.js 是 First Love，motion.js 和 geometry.js 是腕轨迹与指骨，clock.js 和 sampler.js 为声音。ensemble.py 输出在独立 job。当前 .local-work/lilac 来自 jobs/4effaf8a4de67bd28cdd/ensemble，勿自动覆盖。新机器缺本地包时先用技能 ensemble 处理用户授权文件。复核小节后再发布。曲谱来源见 skills/fretglass/references/sources.md。禁止让网上谱覆盖实录时间轴。

## 当前交接 · 55 小节校对版
沿用 D:\项目库\1. Tool\FretGlass 与 http://127.0.0.1:48631/?song=lilac 。先读 skills/fretglass/references/workflows.md，再用 python -X utf8 skills/fretglass/scripts/run.py stagecheck。align_lilac.py 依赖本机 .local-work/ref-play、原始 job 和已发布的 lilac 文件夹，初版备份为 .orig。新版本 analysis.json 必须含 rows，不能直接用 ensemble 初稿覆盖。先校谱再 node build.cjs。逐小节证据表 .local-work/lilac-audit.csv。继续核 41、43、45、47 小节并听辨铺底。不要恢复逐音追踪镜头。

## 当前交接 · Small Happiness 基准及难点预检
D:\项目库\1. Tool\FretGlass，原端口 48631，node server.cjs。先读 skills/fretglass/references/piano-practice.md，再运行 python -X utf8 skills/fretglass/scripts/run.py golden。代码标签 fretglass-small-v1 指向 3729385，冻结的 19 个文件仅在 .local-work/baselines/small-v1。small-baseline.json 记录校验值。恢复时只在新目录验证副本，勿强制重置其他曲目。texture.cjs 是浏览器和命令行共用逻辑，coach.js 显示提示。dual 输出位于独立 job，preflight 读取 practice.json 或 small.json。不要重写基准以让测试通过。


### 原声分离与吉他把位
D:\项目库\1. Tool\FretGlass，node build.cjs 后 node server.cjs --open，http://127.0.0.1:48631/ 。先跑 node handaudio.cjs 和 node auditcheck.cjs。新服务按需读 player.portable.js 和本地 mp3。旧进程用含音频的 player.web.js 兼容包，禁止提交该包、player.js 和录音。生成步骤见 skills/fretglass/references/piano-practice.md。study.js 只移动亮区，保留品号坐标。

吉他 study.js gripGuide 就近选相邻弦和弦指型，非视频实拍。运行 node auditcheck.cjs，再查 Small Happiness 第 81–82 小节。

单手音色入口 solo.js，键色 motion.js。先跑 node colorcheck.cjs、node blendcheck.cjs、node handaudio.cjs --clean。按 skills/fretglass/references/piano-practice.md 生成两档音频再构建。旧进程兼容包约 201 MB，新服务按需读取。

本轮替代旧比例条。单手默认强分离，equalizer.js 独立低切、高切、旁通。pedal.js 从 pedals.json 与导入 MIDI CC64 取踏板，Small 源 .local-work/small.json[1]，Lilac 源 .local-work/jobs/15fbcd84857e305026fa/.local-work/small.json[1]。motifs.js 用当前独奏单音序列查找邻音模进和半音重复。geometry.js 和 motion.js 改钢琴悬指。首查 node build.cjs、node blendcheck.cjs（现为 EQ、踏板和模进）、node practicecheck.cjs、node reachcheck.cjs --lilac 和 python -X utf8 skills/fretglass/scripts/run.py golden。

以本条为准。原手型标签 fretglass-piano-hands-v1 指向 c10a894（含旧 EQ，回看手型请仅对比 hands.js、motion.js、geometry.js）。新版本删除 EQ，solo.js 直接播放录音分轨，默认强分离。node blendcheck.cjs 验证无滤波及踏板和模进。再跑 node handaudio.cjs 和加 --clean 的版本、golden、node reachcheck.cjs --lilac。

当前钢琴使用 hands.js 冰蓝材质，按骨骼权重增强指尖遮盖。原暖灰版本 3f47fbe。motion.js planMotion 计算整曲左右手和双手音区，main.js camera 设固定取景。先跑 node colorcheck.cjs 检查琴键与镜头。

钢琴透明材质参考初版 4ad9bed，保留 hands.js 深度预绘制与指骨权重。先跑 node colorcheck.cjs，检查 Small Happiness 22.45、32.7、108.18 秒黑键和指节。

钢琴手型设置在 hands.js syncLook / fitFingers，按浏览器来源保存在 fretglass.handAlpha 和 fretglass.fingerLength。node build.cjs 后运行 node handlookcheck.cjs、node reachcheck.cjs --lengths 和 node reachcheck.cjs --lengths --lilac。

piano.js 固定音名与首调分行。倍速随 #cameras 放在上方。先跑 node notationcheck.cjs、node practicecheck.cjs、node barcheck.cjs，定位 Small Happiness 第 7 小节 19.043 秒。

钢琴音名行不展示指法。用 node notationcheck.cjs 检查音名与悬停内容。

右手首调列在 piano.js 按 MIDI 音高竖排。node notationcheck.cjs 检查第 8 小节双音，node barcheck.cjs 检查全曲。

keycheck.cjs 同时接受旧版内嵌 base64 音频与新服务按需 URL（.local-work/piano.mp3、piano-c.mp3）。iPad 触控适配先读 HANDOFF 的 iPad 小节。

## iPad 触控与局域网访问
D:\项目库\1. Tool\FretGlass，双击桌面快捷方式或 node server.cjs --open 后，iPad 与电脑连同一 Wi-Fi，Safari 打开 http://fretglass.local:48631/（备用 http://<电脑Wi-Fi IP>:48631/，本机现为 192.168.31.42，DHCP 可能变）。iPad 上的 127.0.0.1 指向它自己，不能直接用。server.cjs 默认监听 0.0.0.0（HOST/PORT 环境变量可覆盖），启动输出域名和直连地址；mdns-alias.cjs 用 multicast-dns 应答 fretglass.local 的 A 记录，按询问来源选同网段地址并优先 Wi-Fi。改动 server.cjs 后旧进程必须重启；若组播或域名解析被路由器拦截，用直连 IP。Clash 等 TUN 会劫持本机对 .local 的解析，所以本机用 ipadcheck 内的 mDNS 查询验证，不要在 Windows 上以浏览器能否打开 fretglass.local 判定。
index.html 含 viewport/apple meta；touch.css 仅在 (hover:none) and (pointer:coarse) 生效：控件最小 44px、16px 文字避免聚焦缩放、28px 滑块拇指、安全区、文件输入放大。stage.css 的悬停底色/透明度规则已包进 @media(hover:hover)，全屏 .show 高度用 100dvh，#exitShow 退出按钮固定在右上；show.js 在无 requestFullscreen 时留在 body.show 并靠退出按钮离开。main.js 不再允许操控 3D 模型：OrbitControls 恒为 enabled=false，指针/捏合/滚轮监听已移除，视角仅由 #both/#left/#right/#playerView/#resetView 按钮调用 camera() 设置。iPad 原声（recording/分轨/合奏/Red Swan）不创建 MediaElementAudioSourceNode（solo.js 的 appleMobile 判定，含 iPadOS 的 MacIntel+touch 伪装），直接由 audio 元素输出并保留 preservesPitch；桌面仍走 WebAudio 图驱动电平表，iPad 上电平表由 clock.js readLevel 按当前帧按住的音估算。播放中拖倍速滑块只更新标签，写入 playbackRate 合并到 160ms 静默或 change 时一次（score.js applyRate），避免 iOS 每次改速率都短暂停顿。触屏倍速条位置：main.js 在 (hover:none) and (pointer:coarse) 下把 .tempo 移到 #seek 之前；touch.css 给 nav .tempo 设固定宽度，竖屏用 order 排成两行（第一行传输+时间，第二行倍速+进度+A/B/取消循环），横屏保持 DOM 顺序（倍速与进度同行）。桌面端不动 DOM，notationcheck 仍查 #cameras #speed。
触屏双击播放/暂停：score.js 监听 pointerdown/pointerup（仅 pointerType=touch），两次落点间隔<340ms 且位移<40px，且按下目标不在 button/select/input/label/a/summary/details/#bars/#moodPlot/#paper/#timeline/#neck/视频 内才触发 play.click()；body.show 时不处理（演示模式单击已是播放暂停）。
macOS/Windows 桌面 Chrome 走原路径。
回归：先 node ipadcheck.cjs（mDNS 与局域网 HTTP、四种 iPad 视口无横向溢出且控件不小于 40px、无遮挡、触摸播放/暂停、调速、切调、分手试听、键色、拖动倍速滑块、点选与拖选小节、点五线谱与起伏图、全屏退回、钢琴与吉他拖动/捏合后 __fretStage() 相机状态不变、iPad 原声 __fretAudio().graph=false 且 0.9× 时 rate=.9/pitch=true、Lilac/First Love/Red Swan 布局）。桌面端再跑 node notationcheck.cjs、barcheck.cjs、practicecheck.cjs、keycheck.cjs、colorcheck.cjs、handlookcheck.cjs、showcheck.cjs 和 FRET_URL=http://127.0.0.1:48631/ node motioncheck.cjs。multicast-dns 已加入 package.json 与 package-lock.json，换机 npm ci 后可用。


iPad 单手/双手切换（#both/#left/#right）由 main.js 在触屏设备包进 #handSwitch 移到 #seek 右侧，并用 .navBreak 强制第二行；播放栏两行固定为：第一行传输按钮+时间，第二行 倍速条+进度条+单手双手+A/B/取消循环。PC 端不执行该迁移，按钮仍留在 #cameras。ipadcheck.cjs 含桌面 1280x800 断言确认 PC 未受影响。


更正：iPad 播放栏内紧邻进度条右侧的应为分手试听「声音」切换 #listenHands（双手/左手/右手），由 main.js 从上方 #keyTools 移入 nav（非钢琴模式隐藏），触屏下 solo.js 使用短标签（音区模式为 全音区/低音/高音）。视角按钮 #both/#left/#right 保持在舞台工具行 #cameras，不再移入播放栏。PC 端 #listenHands 仍在 #keyTools 且保留 听双手/只听左手/只听右手 文案。


新功能（learn.js，构建顺序在 score.js 之前）：(1) 双音标注：pianoScore 在每个双音列下方渲染 .dyadTag（显示大三度/小三度等，放不下时用短名），#notes 追加“右手双音 大三度”，intervalInfo 覆盖单/复音程；(2) 全曲赏析：index.html 底部 #appreciation，setup() 末尾调用 renderAppreciation()，按当前 frames/barOrder 生成 6 张知识点卡（调性与音域、双音音程分布、多音与和弦、和声进行、旋律走向、重复与变化），.apprJump 按钮跳小节，PC 与 iPad 均可见（仅钢琴模式）；(3) 学习模式：#practice 内 #learnToggle 打开 nav 下方 #learnPanel；MIDI 用 Web MIDI API（navigator.requestMIDIAccess，onmidimessage 的 0x90 且力度>0），按对当前帧全部音才 jump 到下一步；弹错计数提示；支持重来（本小节/完成后从头）、跳过、退出、◀▶ 步进；无 Web MIDI 或拒绝权限时提示，并可点按 3D 琴键（Raycaster 命中 keys）作答；测试接口 window.__fretLearn() / __fretLearnInput(midi)。—— 新增 seek 步进：score.js 的 seekBy(delta) + SEEK_STEP=3；PC 按 ←/→ 前后 3 秒（焦点在 input/select/textarea 时不拦截）；触屏在 main.js 把 #seek 和 #seekBack(−3s)/#seekFwd(+3s) 包进 #seekGroup 紧贴进度条两侧，全局 A/B/取消循环在触屏移到第一行。新增 learncheck.cjs（音程表、双音标注、赏析卡片与跳转、方向键 ±3s、模拟 Web MIDI 学习流程、无 Web MIDI 降级）。注意：iPad Safari 不支持 Web MIDI，学习模式在 iPad 上需点按画面琴键或用电脑 Chrome/Edge 接 MIDI 键盘。


字体统一（2026-12-26）：界面全部改用微软雅黑，字体栈 `"Microsoft YaHei","微软雅黑",sans-serif`。index.html 的 body 与 `button,input,select,textarea{font-family:inherit}`、stage.css 中所有 `system-ui`、piano.js SVG 文本默认字体、study.js/bends.js/fretting.js 的 canvas `font` 均已替换；`@font-face Bravura` 仅用于五线谱音符/谱号/变音记号，保留。touch.css 给 `#progression button` 加 `min-width:44px`（雅黑下 “E♭” 按钮会缩到 39px，不足 40px 触控目标）。

学习模式实时键显（learn.js）：新增 `learn.live`（Map：midi → {state:'ok'|'bad'}）；`onmidimessage` 处理 note-on 并新增 note-off（0x80 或 0x90 力度 0）→ `learnRelease`；无 MIDI 时点按 3D 琴键走 `learnTapRelease`。`paintLearnKeys(f)` 统一上色：待弹目标琥珀（emissive 0xb37a16），按对/保持按住的正确音绿色（底色 0x1c9c55 + emissive 0x2bd178），按错的音红色（0xc62828 + 0xef4444）；`LEARN_LIVE_MIN=260ms` 保证快速点按也能看到颜色再消退。`motion.js` 的 `pianoMotion()` 在 `learn.on` 时不再写琴键底色（学习模式键色由 learn.js 接管），退出/完成/重来清空 live 并恢复底色。`window.__fretLearn()` 增加 `live` 与 `tones`（glow/color）供测试。真实 MIDI 设备（Digital Keyboard-1 / Steinberg UR22C-1）本机已确认可收到 note-on/off。

全曲赏析改为底部上拉卡片（stage.css + index.html + learn.js）：`#appreciation` 为 `position:fixed` 底部浮层，默认只露 54px 头部（拖拽条 `.apprGrip` + 标题 + `#apprChev`），`#apprToggle` 支持向上拖/向下拖与点击切换（pointer 事件，`.open`/`.dragging`），展开最大高度 `min(58vh,640px)`（≤760px 宽为 `min(62vh,600px)`），`#apprBody` 内部滚动；收起时 `#apprBody{visibility:hidden}` 防止不可见按钮进入 Tab 顺序或被触控审计误判。点 `.apprJump` 时先 `jump(bar.at)` 再 `revealStage()`：用 `apprSheetTop()`（展开取 `offsetHeight`）计算卡片上沿，平滑滚动窗口把 `#scene`（3D 键盘）居中到卡片上方可视区；`learnEnter()` 自动收起卡片，`renderAppreciation()` 无数据时 `collapseApprSheet()`。`body:not(.show)` 底部留 70px 防止折叠条遮挡页尾。learncheck.cjs 新增上拉拖拽、点击收放、跳转后键盘可见断言，以及绿色/红色/琥珀色与松开清除断言；learncheck 与 ipadcheck 全部通过。


赏析卡片三项升级（2026-12-26 傍晚）：
1) 自由高度：`#appreciation` 改为 `height` 控制（基础 `height:var(--apprPeek)`，`.open{height:auto}` 仅作无 JS 兜底），JS 用 `apprH` 记录当前露出高度，`apprSync()` 统一写 `height` 与 `.open`/`aria-expanded`/`#apprChev`。拖拽在 `pointermove` 时按 `h0-dy` 逐帧改高度、`.dragging` 去掉过渡；松手只在距顶部/底部 ≤24px 时吸附到全开/收起，其余停在松手高度（不再只有全开/收起两档）。`apprMaxH()` 用临时 `height:auto` 量取上限（尊重 `max-height:min(58vh,640px)`，≤760px 为 62vh/600px）。`revealStage()` 用 `apprSheetTop()=innerHeight-apprH`。`resize` 仅在 `apprLastMax>0 && apprH>=apprLastMax-1` 时保持全开（避免首屏 resize 把卡片误判为全开——曾致 iPad 全屏被遮挡）。
2) 句中内联链接：删除卡片末尾的 `去听：第 N 小节…`（`.apprEx`/`barBtn`），`jmp()/jmps()` 生成内联按钮 `第 N 小节 · <内容>`，标签写明跳到的那一节是什么：双音标音程（`小三度`）、柱式和弦标和弦名（`Gm`，title 附组成音）、小节和弦标记标和弦名（`G♭`）、和声进行标 `I→V`、终止标 `V→I`、借用和弦标名称、重复组标 `同 30、50 小节`、变奏标 `变奏型 A/B/C`、音域标 `最低音/最高音`。卡片摘要标签 `.apprTag.apprJump` 也可点，跳到首次出现处。每个链接 title 带小节时间 `m:ss` 与“自动循环…”。
3) 级数中文：`degreeCN()`（`♭VI`→`降六级`、`V7`→`五级属七`、`vi`→`六级小`、`Imaj7`→`一级大七`、`ø7`→`半减七` 等）与 `pairCN()`；和声进行标题 `2 次 V→I（五级→一级）`，小节列表 `♭VI → ♭VI（降六级 → 降六级）`，终止/借用和弦都补中文，小节和弦标记补 `♭VI（降六级）`。
4) 点击即循环：`ui.appreciation` 的 `.apprJump` 处理改为 `repeatBars(lo,hi)`（`data-span=2` 的和声进行/终止连前一小节一起圈；单小节只圈自己），自动设 A/B、`picked` 小节奏并开始播放；`repeatBars()` 现在同步更新 `#a/#b` 文案为 `A xx.xx / B xx.xx`（原先拖选小节不刷新标签）。学习模式下点击只 `jump()` 不自动播放。learncheck 覆盖：拖到 294px/174px 停在中间、拖到顶到最大、拖 900px 才收起、121 个内联链接文本与 title、点击音程小节圈 1 小节并播放、点击和声进行圈 2 小节并自动播放、跳转后键盘回到卡片上方。ipadcheck 通过。


PC 倍速条 / 跳转不滚动 / 五线谱教学化升级（2026-12-26 傍晚二）：
(1) PC 端倍速条也移入播放栏：`main.js` 把 `ui.seek.before(document.querySelector('.tempo'))` 提到 `if(coarseTouch)` 之外——所有端都执行；`#seekGroup` 包裹 `#seek`，PC 端 CSS（stage.css）为 `nav .tempo{flex:0 0 auto;gap:3px}`、`nav .tempo #speed{width:clamp(80px,9vw,150px)}`、`#seekGroup{display:flex;align-items:center;gap:8px;flex:1 1 300px;min-width:0}`；±3s 按钮、`#listenHands` 迁移、`.navBreak` 仍只在触屏分支。`ipadcheck` 桌面断言改为：倍速条在 nav 且紧邻 #seek 左侧同行、可调、无 ±3s/换行/横向溢出，视角按钮/分手试听位置不变。
(2) 点赏析跳转链接不再滚动页面：`ui.appreciation` click 里去掉 `revealStage()`（只 `repeatBars`/`jump`）；learncheck 断言点链接前后 `window.scrollY` 不变。拖动/点击展开卡片本身仍有 revealStage。
(3) 五线谱（piano.js）：
 - 音名（fixedPitch）按手别着色：右手 `ink[1]=#c599ff`（紫）、左手 `ink[0]=#ffae68`（黄/橙），左侧“右手音名/左手音名”标签同色。
 - 左手首调（movableDegree h=0）多音改为上下叠放（同一列 x，高音在上：`cy=312+((n-1)/2-i)*stepY`，`stepY=min(20,56/n)`，字号 `min(stepY*.82,15,colW/fit)`），与右手一致；不再左右并排。
 - 和弦提示：`chordMomentInfo(f)` 仅当 `f.hit.length>=3`（真正和弦）时返回 `{notes,hands,both,handTxt}`；页面上为每个和弦帧画 `.chordBox`（虚线 rect `stroke-dasharray="5 4"` + 左上角和弦名 `b.name`，双手金色/右手紫/左手橙），当前帧加 `.hot` 高亮（pianoScore 里 `hotBoxIdx` 跟踪，重建页时重置）。
 - 当前和弦亮光：`chordFx` 层在帧切换时写入 `.chordGlow`（径向渐变光晕）、两圈 `.chordRing`（缩放涟漪）、`.chordBadge`（如“B♭ 和弦 · 双手同时”深色胶囊）；CSS keyframes 在 stage.css，`prefers-reduced-motion` 下只留静态光晕；`resetChordFx()` 在 `play.onclick` 开始时调用，保证从暂停处播放同一和弦帧也会重新亮一次。
 - 调试钩子：`__fretChordFx()`、`__fretChordBoxes()`、`__fretChordMoments()`。
(4) 和声位置赏析（learn.js）：`barHands` 每小节统计实际发声手别；`handMix(bar)`→双手/左手/右手，`handDetail`→“左手低音 + 右手和弦/旋律”等，`mixSummary` 统计分布，`handTotal` 全曲分布。和声进行卡每个进行条目写“和声位置：双手 N 次、…”，新增“和声位置”段落（全曲双手/仅左手/仅右手小节数、标签含义、点小节可在五线谱上看虚线框）；终止/借用和弦、柱式和弦分布（`chordHands`）同样写明；所有内联小节标签追加 `·双手 / ·左手 / ·右手`（双音标签为 `音程·左手` 等）。learncheck 新增：左右手首调叠放、音名配色、和弦虚线框/亮光/标签、（和声位置文案）断言，且已通过 ipadcheck。


五线谱文字智能避让 + 左右手行分组 + 移除全曲起伏/难点预检（2026-12-26 傍晚三）：
(1) 五线谱行分组：`piano.js` 调整 viewBox 高 406→466、左手首调基线 local 312→322、左手音名基线 8→356（`numY=(h?42:447)-40-headShift`），左侧标签同步为 `左手首调 y=362`、`左手音名 y=401`。现在每手一对：右手音名 / 右手首调在五线谱上方，左手首调 / 左手音名在五线谱下方，中间隔着谱表；左手音程胶囊（by=291）与叠放的首调数字之间留出空隙，不再压字。
(2) 文字避让（`piano.js` 内 `occupied / dyadJobs / boxList / fitLabel / overlapArea`）：
 - 音程胶囊在 `locations` 之后统一摆位（右手 lanes 124,139…；左手 291,286…），只记录最终 rect；胶囊改为 `svg+=boxSvg+dyadSvg`，画在和弦框上方。
 - 和弦框 top padding 18→20；框名不再固定左上，而是候选位依次尝试：above → inside（框内左上）→ insideRight/insideMid → aboveMid/aboveRight → right/left（离框 7px）→ rightAbove/leftAbove → rightMid/leftMid → raised1..4 → belowLeft/Right/Mid；用文字矩形（宽度按中文 11/ASCII 8，高 0.82/0.2em）与 `occupied`（音名、首调数字、胶囊、已放置框名）、`badgeLane`(y86–113，避开瞬时和弦胶囊)、其他和弦框、页面边界（左右/上下）求重叠面积，取首个 0 重叠，否则最小重叠。`chordBox` 增加 `data-label-place` 与 `<text class="chordName">` 便于回归断言。
(3) 移除“全曲起伏”与“难点预检”：`index.html` 删除 `#mood`（moodZoom/moodTitle/moodPlot/moodTicks/moodSeek）与 `#coach`；`build.cjs` 移除 `contour.js`、`coach.js`；`piano.js` 删除 `buildContour/pageContour/syncContour/showPractice` 调用（保留 `colorBars`）；`score.js` 删除 `planPractice()`；删除源文件 `contour.js`/`coach.js` 与旧测试 `coachcheck.cjs`；`stage.css`/`touch.css` 清理相关规则；`ipadcheck.cjs` 去掉 `#moodPlot/#moodSeek` 断言与点击测试；`barcheck.cjs` 删除 mood 对齐断言与旧 406 高度 spacing 断言。
(4) 赏析卡片展开时为页面补底部留白：`learn.js` `apprSync()` 在 `apprOpen` 时设 `document.body.style.paddingBottom=Math.ceil(apprH+18)+'px'`，`collapseApprSheet()` 清空；解决移除顶部面板后页面变短、展开卡片挡住播放栏导致无法滚出的问题。
(5) 回归：`learncheck.cjs` 新增行分组与文字无重叠断言（通过）；`ipadcheck.cjs` 通过（四种 iPad 视口 + 三首曲子 + 桌面 1280 断言）。

常驻服务（2026-12-26 深夜）：
- 服务不再依赖 WorkBuddy 会话：已注册计划任务 `FretGlass Service`（AtLogOn，当前用户），执行 `C:\Program Files\nodejs\node.exe "D:\项目库\1. Tool\FretGlass\server.cjs"`，工作目录为工程目录，无超时、崩溃 1 分钟后重启（最多 999 次）、单实例。任务父进程为 svchost，WorkBuddy 退出不会连带杀掉。
- 手动静默启动可用 `service.vbs`（纯 ASCII，由系统 `wscript.exe` 运行，端口已有 FretGlass 时直接退出）。
- 不要把服务作为 WorkBuddy 后台任务长期运行（会话结束会被回收）；验证时用 `Start-ScheduledTask -TaskName 'FretGlass Service'` 或直接访问 `http://fretglass.local:48631/`。注意工程 git 仓库 local 提交身份为 `Codex <codex@localhost>`。

谱面尺寸恢复（2026-12-26 深夜）：
- 问题：`bff2a55` 为四行分组把 `piano.js` SVG viewBox 高度 406→466，但 `#paper` 纸面高度仍是 47.54vh，`preserveAspectRatio="none"` 把谱面与首调数字/字母上下压扁约 12–13%（`749806e` 未改 `piano.js`）。
- 修复：`stage.css` 按 466/406 等比放大纸面：`#paper` `clamp(367px,47.54vh,617px)` → `clamp(421px,54.57vh,708px)`；`.keys.show #paper` `62.95vh` → `72.24vh`。实测首调数字渲染高度恢复为桌面 18.4px / iPad 19.6px（与 406 版一致）；`ipadcheck.cjs`、`learncheck.cjs` 通过。

分手试听改为纯音频 tab（2026-12-26 深夜）：
- 原因：播放栏同时存在旧 `<select id=solo>`（双手练习/只练左手/只练右手）。选它会触发 `setup()` 重新计算并 `view=0;camera()`，且按手过滤谱面音符，所以视角被重置。
- 处理：`stage.css` 全局 `nav #solo{display:none}`（保留 DOM 供 `selectedIndex` 状态兼容），分手试听只用 `#listenHands` 平级 tab（iPad 播放栏：双手/左手/右手；桌面工具行：听双手/只听左手/只听右手）。点击仅 `setListening()` + `routeHands()` 切分离音频，不触碰 `view`/`camera()` 与 3D 键位。
- `ipadcheck.cjs` 新增：`#solo` 不可见断言、先切右手视角再点左手/右手/双手 tab 时 `window.__fretStage()` 相机参数保持不变断言；通过（四视口布局 + 三首曲子 + 桌面 1280）。

谱面文字放大一档 + 无窗口常驻（2026-12-27 凌晨）：
- 用户反馈 iPad 紫色/黄色音名和首调数字偏小；`piano.js` 将 `fixedPitch`（音名）与 `movableDegree`（首调）最大字号 15→18，行标签 13→15；为让大字号不互相压字，`viewBox` 从 `0 -46 W 466` 扩为 `0 -56 W 496`（`#paper` 基准高度同步 `clamp(430px,55.5vh,722px)`，`.keys.show #paper` 维持 `72.24vh`），左手指名基线 `401→415`（`numY` 447→461）；`stepY`/叠放间距按音符数自适应（2 音 24/13，3 音 18/9.3），叠放字号系数 .82→.76；音名和弦名候选位新增 `raisedMid1..4`（居中左移 10）并更新 `badgeLane` 到 y96–123、和弦徽标下移至 rect y=100/text y=114.5，双音胶囊向右让出徽标区；去掉空小节顶行“延续上小节 · 保持”文案，小节号上移；首调/音名支持按相邻列间距自适应缩字避免压字。实测 iPad 首调数字渲染高 20.4px（旧 19.6px→约 +13% 观感），全曲扫描 `Small Happiness`/`Lilac` 四视口（1180/1024/820/桌面 1360）0 重叠 0 裁切，`ipadcheck`/`learncheck` 全通过。
- 黑窗问题：用户手动关掉之前计划任务直接跑 `node.exe` 弹出的控制台后服务被杀。计划任务动作改为 `C:\WINDOWS\System32\conhost.exe --headless "C:\Program Files\nodejs\node.exe" "D:\项目库\1. Tool\FretGlass\server.cjs"`（Task Scheduler 父进程 conhost，MainWindowHandle=0，无可见窗口），仍保持登录自启/崩溃重启；手动启动可双击 `service.vbs`（`wscript` 隐藏窗口）或 `Start-ScheduledTask -TaskName 'FretGlass Service'`。
