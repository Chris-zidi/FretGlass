# 曲谱与音频来源
- 极琴 Jiqin https://piano.cmdragon.cn/ 。先用 site:piano.cmdragon.cn 加曲名和作者检索。已核对 https://piano.cmdragon.cn/en/library/1zbaygln3 的岩崎太整 Lilac，Mikebloor Dobwood 改编，2 页，页签 D，谱首两升号、4/4、四分音符 120。播放器约 1:50。首段低音约隔两小节换，录音约 119.95 秒，勿整曲匀速缩放。最初只核过首屏，并非官方谱或全曲音符核准。排除 Mrs. GREEN APPLE 同名歌。
- 原版信息 https://www.youtube.com/watch?v=DzpUEONf2Ug 和 https://music.apple.com/us/song/1658168434 。以用户完整 WAV 为准。Lilac 混音与钢琴轨起音在 85ms 内互证，保留部分强音；吉他 175 个候选中的 95 个与钢琴同音且相差不超过 100ms，未证实独立吉他。Other 不等于纯弦乐。
- https://www.bilibili.com/video/BV1LL4y1T7xn/ First Love 教学，150 秒观察手型，366 秒整段亮键。与 Lilac 不同曲。https://www.bilibili.com/video/BV1VY4y1a7TM/ 为 Small Happiness 演奏参考。
- 继续登记有效网站时附直达链接、作者、版本、对齐证据、限制。不同编曲先比开头、段落转换、结尾的低音与主旋律，再采用可对应片段。未核验的谱不自动套用。

更新：极琴 1zbaygln3 两页公开播放事件已核对，55 小节、437 个起音；第 7 小节录音延长，第 48 小节在 92.551 秒。改编谱和原音频有不同配器。页面匹配数字参考两套原始预测，不等于正确率。
钢琴分层教学来源：Indiana University Press、Graham Fitch、Nathaniel School of Music 的直达链接、适用范围和预检提示词见 piano-practice.md。

[Red Swan Solo · Songsterr](https://www.songsterr.com/a/wsa/yoshiki-feat-hyde-red-swan-solo-tab-s571177) 仅作同曲检索线索。未核实其音符、指法和录音版本。当前谱由用户本地录音和分轨校订。

电吉他动态指板参考 [抖抖抖賴米 · AI 即兴伴奏 solo 跟练谱](https://www.douyin.com/video/7718791002501487845)。已看跟练界面的和弦、参考指型、分弦轮廓、亮点与 TAB 的动态关系。仅借鉴读谱设计，歌曲、音视频与曲谱数据各自独立。

- [BV1UF411F7Am p02](https://www.bilibili.com/video/BV1UF411F7Am?p=2) 花水木 DGX-670 纯钢琴伴奏（无人声，106.7 秒示范伴奏）→ hanamizuki-ac。多 P 视频 p01 弹唱版（带人声）不采用；伴奏版选源与判别规则见 [从零到验收](audio-led-piano.md) §0b。
- [BV1WU4y1v7iN](https://www.bilibili.com/video/BV1WU4y1v7iN/) Departures【ピアノ伴奏】（无人声钢琴伴奏，256.9 秒）→ departures。备选：BV1vbCABGE8t 无和声伴奏（全乐队，转写谱噪声大）、BV1Nt411c7d2 ニコカラ（13 分钟合集需切分）。
- [BV1rcU5zUEvB](https://www.bilibili.com/video/BV1rcU5zUEvB/) 未白镇 Littleroot Town 宙斯乐谱钢琴演奏（154.9 秒）→ littleroot。
- [BV1MB4y1578h](https://www.bilibili.com/video/BV1MB4y1578h/) スローなブギにしてくれ（I want you）南佳孝原版录音（193 秒，全乐队+人声）→ `sloboogie`。备选：原版 MV BV1sSZ4YqEfM 是充电专属视频；昭和カラオケ消音版 YouTube 5tCueV7bIbg 下载被 bot 检测拦（yt-dlp 全客户端与 CDP 干净 Chrome 都被 Google sorry 页拦，需要用户本人浏览器的登录态）。
## 同版核对与练习分轨 · 2026-12-27
- 森林小屋是用户的简称。视频 https://www.bilibili.com/video/BV1rm421W7jp/ 的标题为《森の小さなレストラン》。参考 https://chordwiki.org/wiki/%E6%A3%AE%E3%81%AE%E5%B0%8F%E3%81%95%E3%81%AA%E3%83%AC%E3%82%B9%E3%83%88%E3%83%A9%E3%83%B3 。用和声与拍号辅助核对，练习版小节和 6/8 拍点按当前音频锚定，不照抄其他版本的时间。forest_grid.py、forest_score.py、forest_audio.py，先读 HANDOFF.md。
- First Love 弹唱 https://www.bilibili.com/video/BV1iAyfzHEpy/ 以画面亮键转录，区别于上面的教学版。第 72 节右手接 B3，分手属练习建议。核对 firstcheck.cjs。
- Lilac 以同版录音为准。strings.js 用 lilac-layers.json 同步谱、按键和声部试听，不再从旧 strings.json 重排起音。吉他仅 3 个弱候选，编配另列。换声部必须检查播放源和亮键。
- 接力先 node handoff.cjs 检查运行版本与本地素材，再用 node handoff.cjs --test 跑网页验收。中断时读 .local-work/handoff-checks.json 的 current，回到对应检查。

## Hotel California · 电吉他尾奏
- [BV1Bw4m1k7N5 单吉他示范与同步 TAB](https://www.bilibili.com/video/BV1Bw4m1k7N5/)。谱面 1 = D、4/4、74 BPM，按视频绝对时间，音轨约 137.485 秒。以示范的一把主奏和同琴双音为目标。背景有伴奏，左右声道接近一致，无法仅据此判断录音中全部乐手或叠录数。
- 复核先按视频核弦品、读推弦标记，再在混音和未经过谱面筛选的吉他分轨看基频、谐波和瞬态。谱面引导的成品分轨只作练习，不能用它独立证明扒谱正确。第 2 小节 2 弦 12 品上推三个半音，第 11 小节推揉回落转滑，第 19 小节滑到 15 品再揉。其他版本不要套用本曲时间或指法。
- 本地已有同版缓存时在项目目录运行 `.\.local-work\audio\Scripts\python.exe -B -X utf8 hotel_video_audio.py`，再运行 `node build.cjs`、`node hotelvideocheck.cjs`。MIDI 大滑音在弯音轮范围不足时可能换基音，优先以主奏分轨验听。

## 2026-12-29 · 古典钢琴与多声部
- [Orchestrion Rolls · 肖邦降 E 大调夜曲](https://rolls.orchestrion.app/s/chopin-nocturne-op9-2/) · Mutopia 1590，Renato Biolcati Rinaldi 据 G. Schirmer 1881 制谱。[MXL](https://rolls.orchestrion.app/scores/chopin-nocturne-op9-2.mxl) 存入 `.local-work/chopin/mutopia.mxl`，运行 `python -B -X utf8 chopin_score.py`。练习版改编时值、双手、力度与装饰音，沿用 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。[教学视频](https://www.bilibili.com/video/BV1hF4m1A7Hi/) 的原声只在本机使用，开头 0–33 秒、第 5–8 小节 1073.54–1108.30 秒，另有后半段九段教学。全曲 34 小节采样版另计。
- [Orchestrion Rolls · 月光奏鸣曲第一乐章](https://rolls.orchestrion.app/s/beethoven-moonlight-sonata-1/) · Mutopia 276，Stewart Holmes 据 Berners 1908 版制谱，A. Winterberger 编订。[MXL](https://rolls.orchestrion.app/scores/beethoven-moonlight-sonata-1.mxl) 存入 `.local-work/moonlight/mutopia.mxl`，运行 `python -B -X utf8 moonlight_score.py`。练习版改编连音、声部、练习手别、力度与和声，沿用 [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/)。没有指定演奏录音。转换时按 voice 和 backup 处理复调，同键合并后保留每个原声部时值。
- 复用时先核版本、弱起和拍号。教学视频的讲解与实奏分开，先定位纯示范，再用低音锚定每拍。源谱时值、手离键和踏板分开。重建后执行 `node build.cjs` 与 `node classicalcheck.cjs`。新曲独立核对拍点和授权，勿复用旧曲音频或时间点。

### 肖邦 Op.9 No.2 · 同一乐句的两遍示范
- [第 7 小节合手](https://www.bilibili.com/video/BV1hF4m1A7Hi/?t=1090) 和 [右手单练](https://www.bilibili.com/video/BV1hF4m1A7Hi/?t=1590) 各有 23 个右手音。先按音序检查漏音与重复音，再分别保留两次的录音时间。快速装饰音与左手有微小错位时，用慢放和谱峰复核，勿把邻近左右手一律对齐。报数里的语音不录成音符。
- 同版音轨缓存约 2672.69 秒。在 FretGlass 目录运行 `.\.local-work\audio\Scripts\python.exe -B -X utf8 chopin_lessons.py --audio`、`node build.cjs` 和 `node classicalcheck.cjs`。九段索引见 CHOPIN-HANDOFF.md，换曲复用核对方法，重新测定时轴、指法及分段。

### Op.9 No.2 · 手型、亮键与音轨
- 同版 [颤音说明](https://www.bilibili.com/video/BV1hF4m1A7Hi/?t=1526) 与 [华彩转腕示范](https://www.bilibili.com/video/BV1hF4m1A7Hi/?t=2527)。在 FretGlass 目录复用 1080p、30 fps 缓存，运行 `.\.local-work\audio\Scripts\python.exe -B -X utf8 chopin_frames.py --preview`。详见 CHOPIN-HANDOFF.md。重建后跑 node gesturecheck.cjs。缺原片时保留仓库帧表，不用另一版本覆盖。
- 本版上方亮键比声音约早 0.23 秒。新素材先核同一键的多次起音与消灯，分别估计片段偏移，按同音高、手别和时序配对，再核对真实手部。音频起点、手指离键、余响、踏板分开。被遮挡的指号写参考，没拍脚时只标录音推测。不要照搬本版像素坐标、时间差、曲调和换指。

### 钢琴演奏与混音 · 五个核对样本
- [《约会》BV1JW411D7rX](https://www.bilibili.com/video/BV1JW411D7rX/) 是 RADWIMPS 约 245 秒的配器版，画面无按键。以此混音和独立钢琴估计为主。检索候选有[极琴 BiBiPiano 版](https://piano.cmdragon.cn/en/library/yzyeb8nv)、[Onakaru 58 小节钢琴版](https://musescore.com/user/24865396/scores/6451016)、[90 小节五重奏版](https://musescore.com/user/28892667/scores/6520310)。只核到检索页版本信息，没拿这三份谱作逐音验证。本次按录音分成 77 个练习小节。教学拍号与手别有估算。
- [《原神主题曲》BV1Mh411t7nY](https://www.bilibili.com/video/BV1Mh411t7nY/) 只取 7.700 到 138.500 秒双手常速。25 fps，蓝左粉右。用亮键定手别和指号，音轨定起音，视频熄灯定放手。首个 5 指在淡入，人工复核。284 个键灯均有同音高支持，多出的 23 个模型候选不单独加入。复用 genshin_score.py 时重测视频布局、字模、帧率和片段边界。
- [巴赫钢琴版 BV1GA411i7Uu](https://www.bilibili.com/video/BV1GA411i7Uu/) 有键灯及谱面。反复段各自定时，第 24、36 小节颤音按录音展开。末和弦约 306.22 秒，视频切在 306.99 秒。
- [完整夜曲演奏 BV1EQUUzkEVd](https://www.bilibili.com/video/BV1EQUUzkEVd/) 配 [Mutopia 1590 谱](https://rolls.orchestrion.app/s/chopin-nocturne-op9-2/)。与 BV1hF4m1A7Hi 的教学片段分开，不移用教师指法或速度。
- [Paul Pitman 为 Musopen 录制的月光第一乐章](https://commons.wikimedia.org/wiki/File:Ludwig_van_Beethoven_-_sonata_no._14_in_c_sharp_minor_%27moonlight%27%2C_op._27_no._2_-_i._adagio_sostenuto.ogg) 配 [Mutopia 276 谱](https://rolls.orchestrion.app/s/beethoven-moonlight-sonata-1/)。只裁开头 4.2 秒静音，声部音轨是从同一原声估计得到。
- 操作命令与核对边界在项目 CHOPIN-HANDOFF.md 首节，验收用 `node livecheck.cjs` 或 `node livecheck.cjs date`。

## DNF · 鲁夫特悬空海港（旧）

- [BV1cA4y1o7TW 第 1 段](https://www.bilibili.com/video/BV1cA4y1o7TW/?p=1)，用户短链 [s8qAJEu](https://b23.tv/s8qAJEu)。cid 737577677，解码为 44.1 kHz、4,536,320 帧，约 102.864 秒。只用这份旧版，切勿混入新版 P2。没有手和键盘实拍，指法、弦品、踏板均为估计。
- [Lufthafen 多轨 MIDI 资料](https://www.midishow.com/midi/dungeon-and-fighter-lufthafen-midi-download-265909)、[吉他参考](https://www.bilibili.com/video/BV1au411b779/)、[钢琴改编](https://www.mapred.cn/gqp/32016) 供查版本和编制。只核查公开索引信息，未导入外部音符。6/8 是结合低音、鼓点和录音强拍整理的练习划分，非原谱确认拍号。
- [Sony PianoPoet](https://github.com/sony/pianopoet-open) 与 [模型](https://huggingface.co/loubb/pianopoet) 做独立对照。[YourMT3+ ONNX 转换](https://huggingface.co/ONLY4DarkKnight/YourMT3-plus-onnx) 提取乐器候选，[Beat This!](https://github.com/CPJKU/beat_this) 提供拍点，[ADTOF 转换](https://huggingface.co/thebluescreen/adtof-drums-onnx) 提供鼓件激活。模型与录音留在本机。重建命令和验证边界见项目 LUFT-HANDOFF.md，指针检查用 `node cursorcheck.cjs`。

## 萨蒂 · Gymnopédie No. 1 / 裸体舞曲 / 吉诺佩蒂第一号

- [指法参考 BV1tG41117Fp](https://www.bilibili.com/video/BV1tG41117Fp/) 来自 [第一条短链](https://b23.tv/iwPQZw6)。用 1280×596、30 fps 的参考视频和 satie_reference.py 读琴键亮起，展开后 78 小节 455 个键与谱对应。手部遮挡下的指法是建议。严禁把这个视频的秒数带到别的演奏上。
- [默认演奏 Olga Scheps](https://www.bilibili.com/video/BV1m4411k793/) 来自 [第二条短链](https://b23.tv/QPWHYtm)，另有[来源链接](https://youtu.be/KAPQd8tPFuQ)。本机 AAC 保留原流，去除片尾数字静音后 190.100 秒。第 19 节实际演奏与谱有差别，第 68 节低音保留疑点。
- [另一份录音 Gymnopedie No. 1](https://commons.wikimedia.org/wiki/File:Gymnopedie_No._1_(ISRC_USUAN1100787).mp3)，Kevin MacLeod (incompetech.com)，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。187.089 秒，MP3 320 kbps。原调原件、分手分离及 C 调练习衍生音频只在本机。它是另一位演奏者，有独立时间轴。
- [Mutopia 37](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=37) 公开 MIDI 与 [MuseTrainer MusicXML 固定版本](https://github.com/musetrainer/library/blob/9128876f6164d96997c877a2be843349a32bdabb/scores/Gymnopdie_No._1__Satie.mxl) 核对音高与反复。谱表不能确定演奏时由哪只手弹。命令见 [从零到验收](from-zero.md)。

## 录音直出钢琴谱（无谱录音）· 2027-01

- [火花 Sparkle · BV11Y4y1E7th](https://www.bilibili.com/video/BV11Y4y1E7th/)，Lazypianist 钢琴改编演奏，372.906 秒，B 大调，约 123 BPM 三连音网格。只作听写素材，音频与分轨留在本机 `.local-work/huohua/`、`.local-work/hands/huohua/`。同曲两个演唱伴奏（BV1rKCJBAEzi movie ver 8:48、BV1f7m6YzEeG Original ver 6:48）只存在用户工作区，未用于谱面。
- [花水木 ハナミズキ · BV1KT411c7g3](https://www.bilibili.com/video/BV1KT411c7g3/)，転載自広橋真紀子 钢琴独奏，331.325 秒，E 大调，约 65.4 BPM 有 rubato，十六分网格 16 格/小节，87 小节。同曲候选还有 BV1dp411f7cP（CANACANA）、BV1k44y1874b（Synthesia 精扒谱）、BV194411t7j4，仅检索未采用。和声对照用公开和弦进行（chordog tabs/94813，原曲 E 调主歌 E–B–C♯m–E / A–E–F♯m7–B7、副歌 E–G♯7–C♯m），只核段落不照抄其节奏。音频与分轨在本机 `.local-work/hanamizuki/`、`.local-work/hands/hanamizuki/`。
- 操作步骤与判读见 [录音直出钢琴谱](audio-led-piano.md)。曲谱是模型听写初稿，不是原版乐谱；自动检查通过不等于逐音核准。
- [环佩凭栏望千帆 Maiden's Longing · BV1ev4y1M7Kw](https://www.bilibili.com/video/BV1ev4y1M7Kw/)，Peirato 编配、B 站 UP 真钢琴演奏，74.582 秒，E 大调，quarter≈114.8 BPM 十六分网格 16 格/小节，33 小节。原曲为 HOYO-MiX《神岩阅世之行》璃月云来海白天 BGM（古筝+乐队，78 秒循环），无官方钢琴版；调性外部三重印证（原曲古筝 1=E、poppiano 4♯/E 大调、MuseScore E/C♯m 18 小节 37s）。备选 BV1vo4y1U7Hr（钢琴演奏版）、BV1MZ4y1Z75X（Peirato Synthesia，仅对照）仅检索未采用；BV1CS4y1z7bD 是原琴游戏音源，排除。音频与分轨在本机 `.local-work/maidens-longing/`、`.local-work/hands/maidens-longing/`。
- [赛丽亚的旅馆 (ACT.5-大转移前) Gate New · BV1ve411174W](https://www.bilibili.com/video/BV1ve411174W/)，DNF 官方 OST 原曲搬运（2023 专辑《旅途的回响》曲目 Gate New，修复母带版），103.421 秒，E♭ 大调，quarter≈65.4 BPM 十六分网格 16 格/小节，28 小节。BGM 本身是钢琴+合成器铺底的密集琶音织体，Transkun 支持率仅 25%（>50% 规则：和声孤立音判定，全曲仅 5 个调外孤立音）——谱面为 ByteDance 主模型初稿，以音频为准。备选原曲搬运 BV1Lh41117nu/BV1gD4y1P7yD/BV1btMs6zEL8；Cuppix 系列 BV1ak4y197zK（赛丽亚之歌/ACT.1-4 Gate）、BV1v54y1Q7ds（60版本）、BV1iV411k7qs（大转移后）是不同版本曲目，勿混。音频与分轨在本机 `.local-work/seria-gate-new/`、`.local-work/hands/seria-gate-new/`。
- [金风玉露 · BV15V4y1X7s2](https://www.bilibili.com/video/BV15V4y1X7s2/)，钢铁女侠V 真钢琴独奏（陈致逸《天涯明月刀》七夕主题配乐，2015 初版民乐 / 2016 ReMastered 钢琴+竖琴实录版 / 爱意·金风玉露变奏 / 风月缠绵 / 星河良宵 / 夜雨迟 为同旋律变奏家族），103.398 秒，G 大调，quarter≈87.6 BPM（外部 MIDI 参考 90）十六分网格 16 格/小节，35 小节。钢琴独奏支持率 93.5%，逐条判定 14 条。变奏家族各版调性配器不同，用户点名「钢琴曲版本」时选真钢琴独奏源；备选 BV1qr3Ez4Eu8（爱意变奏钢琴 113s）、BV14DkQzEEwD（鲍释贤工作室 149s）仅检索未采用。音频与分轨在本机 `.local-work/jinfeng-yulu/`、`.local-work/hands/jinfeng-yulu/`。
- [心做し · BV1ot42147Kp](https://www.bilibili.com/video/BV1ot42147Kp/)，飞鱼_P 实录 majiko 版乐队排练的钢琴声部（Roland JUNO-DS88 电钢琴，附谱），277.717 秒，D♭ 大调记谱（K-S/直方图/和弦三证为 C♯ 大调＝D♭ 等价调，fifths=7 会渲染 NaN 故写 fifths=-5 tonic=1），quarter≈83.35 BPM（外部 ChordU 83.65）十六分网格 16 格/小节，94 小节。蝶々P 原曲（GUMI Vocaloid），majiko 翻唱为著名编曲；本源是纯钢琴伴奏无人声，适合弹唱。支持率 74.6%（电钢琴密集织体），组级判定 51 条 + 1 条八度误报（bar 94 G♯6）。备选 BV1vxt5e8ELF（majiko 和声版伴奏，全乐器）、BV1cF411P7iF（蝶々P 原曲 OFF VOCAL）仅检索未采用；「majiko 纯伴奏」BV1v8t5eoEA5 已失效（-404）。音频与分轨在本机 `.local-work/kokorozuki/`、`.local-work/hands/kokorozuki/`。
- [雪の華 · BV1gp4y1L7TT](https://www.bilibili.com/video/BV1gp4y1L7TT/)，专业编排钢琴伴奏教学演示版（纯钢琴无人声，349.809 秒，适合弹唱），B 大调，quarter≈68.9 BPM 十六分网格 16 格/小节，99 小节 1507 音。外部 mymusic5 CANACANA 版（5 升号/99 小节/60~68 BPM）与扒谱结果完全吻合。调外还原音多为 A♯7（V7/iii）、D♯7 次级属和弦的和弦音，双模型同报保留。备选 BV11P411u7Cg（官方カラオケ，钢琴+弦乐）、BV18fmBBVEJu（生田绘梨花版）仅检索未采用；班得瑞《雪之梦》是完全不同的曲子勿混。音频与分轨在本机 `.local-work/yukinohana/`、`.local-work/hands/yukinohana/`。
- [SWEET MEMORIES（幾田りら版）· BV1xy4y1M7ys](https://www.bilibili.com/video/BV1xy4y1M7ys/)，幾田りら/YOASOBI・ikura 电台先行完整版（松本隆 50 周年 tribute 专辑《風街に連れてって！》，245.056 秒），E♭ 大调，quarter≈68.9 BPM **三连摇摆网格 12 格/小节**（拍内直方图 0/⅓/½/⅚ 实锤；Chordify 官方原曲 E♭/68 BPM/A♭-B♭-A♭m 印证），69 小节 1666 音。混音源（钢琴+人声+鼓+弦乐），Transkun 支持率 52% → 和声孤立音判定 62 条，谱面以音频为准。前奏 A♭→B chromatic mediant vamp 与 27–30 小节五步级进下行是本曲看点。音频与分轨在本机 `.local-work/sweet-memories/`、`.local-work/hands/sweet-memories/`。
- [眼鼻嘴 Eyes, Nose, Lips · BV1UB4y1R71T](https://www.bilibili.com/video/BV1UB4y1R71T/)，纯钢琴伴奏全曲（mapianist 谱源，232.478 秒，适合弹唱），C 大调，quarter≈72.8 BPM 十六分网格 16 格/小节，69 小节 1619 音。Hooktheory/Chordify 官方 Key C/72 BPM/副歌 Fm–C–E–Am 印证；61–69 小节整曲升 C♯ 与原曲编排一致。组级判定 145 条（31% 无支持为 Transkun 系统性漏内声部，如实保留）。备选 BV1ibhVzfEe1（伴奏搬运）、BV1p64y1X736（官方伴奏）仅检索未采用。音频与分轨在本机 `.local-work/eyes-nose-lips/`、`.local-work/hands/eyes-nose-lips/`。
- [慢慢喜欢你 · BV1YU2HYkEZd](https://www.bilibili.com/video/BV1YU2HYkEZd/)，钢琴伴奏弹唱版（221.376 秒，适合弹唱），G 大调，quarter≈65.4 BPM 十六分网格 16 格/小节，57 小节 1628 音。外部三证：直方图前 7 名恰好 G 大调七声音集（G/A/D/B/E/C/F#）、低音根音群 B/G/A/E、91jtp「G 调指法编配」和弦进行逐个对上（C#=A7、D#=B7/Cm、G#=E7 全部互证）。Transkun 稀疏（628/1657，30.4% 支持率）为伴奏稀疏织体所致，§5 组级判定升级为和弦相容过滤（整小节两和弦并集 + 邻小节过渡），86 条待核、无「仅主模型」噪声条目。音频与分轨在本机 `.local-work/manman-xihuan-ni/`、`.local-work/hands/manman-xihuan-ni/`。
- [你把我灌醉 · BV16sja6PEb5](https://www.bilibili.com/video/BV16sja6PEb5/)，键盘伴奏弹唱版（284.723 秒，适合弹唱），A 大调，quarter≈68.0 BPM 十六分网格 16 格/小节（median 0.064 全家族最干净），77 小节 1326 音。外部三证：A 调编配谱和弦逐个对上（前奏 Bm7b5=外部谱 Dm6/A 同音异记；桥段 F-G-A=原曲 Db-Eb-F 的 bVI-bVII-I）、第 59 小节起整曲升 B♭ 与原曲尾段升调同构。Transkun 支持率 94.2%，107 条待核（106 借用/转位和弦音 + 1 调外孤立音）。原曲为 F 大调（黄大炜 1994），A 调为伴奏源编配调。音频与分轨在本机 `.local-work/wo-ba-wo-zui-zui/`、`.local-work/hands/wo-ba-wo-zui-zui/`。
- [Blue Hour · BV1pg4y1174o](https://www.bilibili.com/video/BV1pg4y1174o/)，原版 OST（166.603 秒，弦乐+键盘编曲片段），G 大调，quarter≈50.7 BPM 十六分网格 16 格/小节（k=4，phase 0.885 / median 0.118），35 小节 1015 音 6 处待核。外部三证：直方图前六名 G 大调七声音集（C/B/G/E/D/F#）、虫虫钢琴《Blue Hour》谱标注 G 调（并注明「不是完整版，少转调后的内容」）、build 出的和弦表 1-24 纯 G 调内 + 第 25-35 小节整曲升 A♭（E♭maj7-A♭-Cm-D♭maj7 与开头 G-Bm-D-C 平行）。键盘低音区仅 22 音——低音由弦乐长音承担，是 OST 编曲特征。Transkun 支持率 29.5%（组级判定家族，gen_review_bh.py 和弦相容过滤）。弦乐分轨 ensemble 产物在本机 `.local-work/jobs/7d69b36ced13c30890fe/ensemble/`（370 键盘音 + 258 lead 音，55 个强信号集中在 50-70s 与 130-140s 弦乐主题段），弦乐面板 band 通用化待接入。音频与分手音轨在 `.local-work/blue-hour/`、`.local-work/hands/blue-hour/`。
- [未来へ · BV1KE421u7Bd](https://www.bilibili.com/video/BV1KE421u7Bd/)，KTV 纯伴奏版（333.159 秒，弹唱用），F 大调，quarter≈76.0 BPM 十六分网格 16 格/小节（k=4，median 0.031），105 小节 4840 音 35 处待核。外部三证：Chordify F 大调 77 BPM、和弦逐个对上（F-Dm7-B♭-Gm7-C、Am-Dm、B♭m 借用第 23/39 小节、B♭7 属七）。Transkun 支持率 40.5%（组级判定 gen_review_kiroro.py）。KTV 伴奏含鼓点节拍极稳。音频与分轨 `.local-work/kiroro-mirai-he/`、`.local-work/hands/kiroro-mirai-he/`。
- [Truth · BV1St411H7Bs](https://www.bilibili.com/video/BV1St411H7Bs/)，原版完整 MV（350.085 秒，剪辑为 267.2 秒歌曲本体——250s 后为片尾附片内容、非 F# 调），F 大调（tonic=5/fifths=-1），84.72 BPM，16 格 k=4（median 0.071），92 小节 1634 音。**结构：1-20 小节 F 大调 → 21-24 C# 属准备 → 25 起整曲升 F# 大调**（与开头平行：F-C-Dm→F#-C#-D#m）。外部印证：Chordify Dm/86 BPM 部分吻合，F→F# 升调为原曲经典手法。Transkun 支持率 17.1%（人声+弦乐混合，组级判定 gen_review_truth.py，55 待核全为调外音：F# 段音在 F 调视角下的固有标法 + 75-82 小节桥段置信度低）。先前的「純K用」伴奏 BV1kXNSeEEMj 后段过薄已弃用（60s 后每 10s 仅 10-20 音）。音频与分轨 `.local-work/yuna-truth/`、`.local-work/hands/yuna-truth/`。
- [《月光》Clair de Lune · BV1QK4y1T7to](https://www.bilibili.com/video/BV1QK4y1T7to/)，罗曼耶卓 (Oskar Roman Jezior) 钢琴独奏（318.997 秒），D♭ 大调（tonic=1/fifths=-5），**9/8 拍**（beats_per_bar=9、ticks=18、phase 0.870，拍=八分音符 114.84 BPM），65 小节 1471 音 74 处待核。直方图恰为 D♭ 大调七声音集（G#238 C#227 F#215 D#213 A#194 F156 C104 + E45 经过音）。Transkun 支持率 94.9%（逐条判定）。古典 rubato 曲：网格与和声估算仅供参考（每小节 3 和弦多见误识，LESSONS 已注明）。**audiotake 新增 `beats_per_bar` / `meter` 参数**（默认 4/4 不变）。review 生成器改进：支持判定用未量化原始 t（量化漂移曾导致 281 条假待核 → 修正后 74）。音频与分轨 `.local-work/debussy-clair-de-lune/`、`.local-work/hands/debussy-clair-de-lune/`。
