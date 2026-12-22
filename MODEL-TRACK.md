# FretGlass 模型更新记录

本机每周日 10:00 由 Codex 自动检查。运行环境 D:\项目库\1. Tool\FretGlass。项目内 .local-work/audio 为隔离分析环境。保留相邻 hotel-california-chord-trainer 的 backend/.venv 和 ai_transcription_lab/envs/transkun-venv，不在共享环境更新包。

## 当前基线

- 钢琴使用 ByteDance 高分辨率模型和 Transkun 2.0.1。Small Happiness 视频 BV1VY4y1a7TM，约 269 秒。transcribe_piano.py 调用训练器 piano_amt；transkun.exe .local-work/small.wav .local-work/small.mid --device cuda。两个输出分别 1228、1185 音。Transkun 候选中 1161 个有同音高且相差 55ms 以内的对应事件，非标注集准确率。arrange.py 在隔离环境筛选双模型结果并导出，1218 音、792 组起音。MIDI 保留力度和踏板，MusicXML 为估算 4/4、112 BPM 阅读谱，非原版排版，分手待校对。
- 吉他 Demucs htdemucs_6s、Basic Pitch、BTC、Sync Toolbox 1.4.1，见 HANDOFF.md。演奏建议和原谱信息分别处理。
- 关注 https://pypi.org/project/transkun/ 及 https://github.com/Yujia-Yan/Transkun 。关注 https://arxiv.org/abs/2610.29222 的混合乐器起音研究，以及 https://github.com/cwitkowitz/guitar-transcription-continuous 的连续推弦音高。当前没有据此切换。不能把论文中的合奏结果推断为独奏提升。

## 更新验收

查官方版本、权重来源与许可，隔离部署，和同一批片段按同口径比较，缺少标注时不要把模型间一致率当真值。优先改善不确定处、漏音、重复音、踏板和时值，记录运行时间和资源，保留上一个可回退的构建。禁止覆盖用户音频和手工校准。通过 node build.cjs、node performancecheck.cjs、node check.cjs、node look.cjs、node pianocheck.cjs、node showcheck.cjs。node wavecheck.cjs 成功退出后再 python verify.py，最后复核桌面窗口。
