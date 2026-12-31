# FretGlass 模型更新记录

本机每周日 10:00 由 Codex 自动检查。运行环境 D:\项目库\1. Tool\FretGlass。项目内 .local-work/audio 为隔离分析环境。保留相邻 hotel-california-chord-trainer 的 backend/.venv 和 ai_transcription_lab/envs/transkun-venv，不在共享环境更新包。

## 2026-12-31 · 本机实际运行的补充模型

模型仅供估计，不自动覆盖已校谱面。只上传脚本和谱面。缓存和音频均在 .local-work。原始项目与转换版链接见 [来源表](skills/fretglass/references/sources.md)。

- Sony PianoPoet 用 pianopoet-open 0c6c4fc、aria-utils 4ed0749、loubb/pianopoet 340422e 的 pianopoet.safetensors。本机用训练器的 Python，WAV 适配和纯转谱入口见 poet_review.py。与当前练习谱按同音高、±80 ms 一对一比较，原神 283/284、巴赫 1206/1229、约会 614/631、海港 349/415。仅是对应数，不能代表准确率。原神的两处单边事件已通过亮键画面复核并保留原谱。
- 海港用 htdemucs_6s 分轨、ByteDance 钢琴转写、PianoPoet 对照。吉他用 Basic Pitch 和 YourMT3+ 两路，鼓用 ADTOF、YourMT3+ 和混音互证，强拍检查用 Beat This!。ensemble_models.py 固定 ONNX 转换版及其摘要，执行前校验。PianoPoet 和 ADTOF 相关权重仅按非商业用途使用。谱面由项目脚本另行编排，模型不负责确认琴种、左手位置或实际踏板。
- 命令和新曲复用边界见 LUFT-HANDOFF.md。模型仓库有新版本时先独立复核，不自动覆盖本机已通过验收的模型或 Small Happiness 基准。

## 当前基线

- 钢琴使用 ByteDance 高分辨率模型和 Transkun 2.0.1。Small Happiness 视频 BV1VY4y1a7TM，约 269 秒。transcribe_piano.py 调用训练器 piano_amt；transkun.exe .local-work/small.wav .local-work/small.mid --device cuda。两个输出分别 1228、1185 音。Transkun 候选中 1161 个有同音高且相差 55ms 以内的对应事件，非标注集准确率。arrange.py 在隔离环境筛选双模型结果并导出，1218 音、792 组起音。MIDI 保留力度和踏板，MusicXML 为估算 4/4、112 BPM 阅读谱，非原版排版，分手待校对。
- 吉他 Demucs htdemucs_6s、Basic Pitch、BTC、Sync Toolbox 1.4.1，见 HANDOFF.md。演奏建议和原谱信息分别处理。
- 关注 https://pypi.org/project/transkun/ 及 https://github.com/Yujia-Yan/Transkun 。关注 https://arxiv.org/abs/2610.29222 的混合乐器起音研究，以及 https://github.com/cwitkowitz/guitar-transcription-continuous 的连续推弦音高。当前没有据此切换。不能把论文中的合奏结果推断为独奏提升。

## 更新验收

查官方版本、权重来源与许可，隔离部署，和同一批片段按同口径比较，缺少标注时不要把模型间一致率当真值。优先改善不确定处、漏音、重复音、踏板和时值，记录运行时间和资源，保留上一个可回退的构建。禁止覆盖用户音频和手工校准。通过 node build.cjs、node performancecheck.cjs、node check.cjs、node look.cjs、node pianocheck.cjs、node showcheck.cjs。node wavecheck.cjs 成功退出后再 python verify.py，最后复核桌面窗口。
