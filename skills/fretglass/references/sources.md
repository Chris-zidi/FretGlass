# 曲谱与音频来源
- 极琴 Jiqin https://piano.cmdragon.cn/ 。先用 site:piano.cmdragon.cn 加曲名和作者检索。已核对 https://piano.cmdragon.cn/en/library/1zbaygln3 的岩崎太整 Lilac，Mikebloor Dobwood 改编，2 页，页签 D，谱首两升号、4/4、四分音符 120。播放器约 1:50。首段低音约隔两小节换，录音约 119.95 秒，勿整曲匀速缩放。最初只核过首屏，并非官方谱或全曲音符核准。排除 Mrs. GREEN APPLE 同名歌。
- 原版信息 https://www.youtube.com/watch?v=DzpUEONf2Ug 和 https://music.apple.com/us/song/1658168434 。以用户完整 WAV 为准。Lilac 混音与钢琴轨起音在 85ms 内互证，保留部分强音；吉他 175 个候选中的 95 个与钢琴同音且相差不超过 100ms，未证实独立吉他。Other 不等于纯弦乐。
- https://www.bilibili.com/video/BV1LL4y1T7xn/ First Love 教学，150 秒观察手型，366 秒整段亮键。与 Lilac 不同曲。https://www.bilibili.com/video/BV1VY4y1a7TM/ 为 Small Happiness 演奏参考。
- 继续登记有效网站时附直达链接、作者、版本、对齐证据、限制。不同编曲先比开头、段落转换、结尾的低音与主旋律，再采用可对应片段。未核验的谱不自动套用。

更新：极琴 1zbaygln3 两页公开播放事件已核对，55 小节、437 个起音；第 7 小节录音延长，第 48 小节在 92.551 秒。改编谱和原音频有不同配器。页面匹配数字参考两套原始预测，不等于正确率。
钢琴分层教学来源：Indiana University Press、Graham Fitch、Nathaniel School of Music 的直达链接、适用范围和预检提示词见 piano-practice.md。

[Red Swan Solo · Songsterr](https://www.songsterr.com/a/wsa/yoshiki-feat-hyde-red-swan-solo-tab-s571177) 仅作同曲检索线索。未核实其音符、指法和录音版本。当前谱由用户本地录音和分轨校订。

电吉他动态指板参考 [抖抖抖賴米 · AI 即兴伴奏 solo 跟练谱](https://www.douyin.com/video/7718791002501487845)。已看跟练界面的和弦、参考指型、分弦轮廓、亮点与 TAB 的动态关系。仅借鉴读谱设计，歌曲、音视频与曲谱数据各自独立。

## 同版核对与练习分轨 · 2026-12-27
- 森林小屋是用户的简称。视频 https://www.bilibili.com/video/BV1rm421W7jp/ 的标题为《森の小さなレストラン》。参考 https://chordwiki.org/wiki/%E6%A3%AE%E3%81%AE%E5%B0%8F%E3%81%95%E3%81%AA%E3%83%AC%E3%82%B9%E3%83%88%E3%83%A9%E3%83%B3 。用和声与拍号辅助核对，练习版小节和 6/8 拍点按当前音频锚定，不照抄其他版本的时间。forest_grid.py、forest_score.py、forest_audio.py，先读 HANDOFF.md。
- First Love 弹唱 https://www.bilibili.com/video/BV1iAyfzHEpy/ 以画面亮键转录，区别于上面的教学版。第 72 节右手接 B3，分手属练习建议。核对 firstcheck.cjs。
- Lilac 以同版录音为准。strings.js 用 lilac-layers.json 同步谱、按键和声部试听，不再从旧 strings.json 重排起音。吉他仅 3 个弱候选，编配另列。换声部必须检查播放源和亮键。
- 接力先 node handoff.cjs 检查运行版本与本地素材，再用 node handoff.cjs --test 跑网页验收。中断时读 .local-work/handoff-checks.json 的 current，回到对应检查。
