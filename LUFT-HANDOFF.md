# 鲁夫特悬空海港 · 旧版 P1

## 接手先验收

PowerShell 进入真实目录，已有素材时只需要第一组检查。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
node handoff.cjs
node cursorcheck.cjs luft
node luftcheck.cjs
.\.local-work\audio\Scripts\python.exe -B luft_score.py --check
python -B -X utf8 luft_guitar.py --check
..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe -B poet_review.py --check-only --chart
```

[入口](http://127.0.0.1:48631/?song=luft&bar=17) 默认原声合奏。按空格，按「吉他指板」试听扫弦，按「鼓组节奏」单听鼓，右侧下拉选旧版原曲合奏能听着原声看同一份分谱。暂停切轨保持时间和暂停状态。钢琴双手支持分手试听、高低音及 C 调练习，移调只用分离钢琴。换到吉他或鼓会回原调。桌面 Chrome 和触控模拟测到的声音指浏览器输出分析，不代表实际 iPad 扬声器验收。

- `luft.js` 决定视图和音源。`luft_views.js`、`luft_views.css` 绘制固定 0–12 品、连续 TAB 和鼓格。发音按估计时间，不按格子取整后的时间。`classical.js` 调用统一小节、分段、循环和拍灯。主时间 t 由同一时点的音频驱动。
- [第 8 节](http://127.0.0.1:48631/?song=luft&bar=8) 先听军鼓加花，接第 9 节的底鼓。[第 37 节](http://127.0.0.1:48631/?song=luft&bar=37) 调性估计从 A♭ 转至 B♭。第 45 节有尾响，吉他估计到 85.634 秒停止高亮。第 46 节回到 A♭。[第 51 节](http://127.0.0.1:48631/?song=luft&bar=51) 和第 52 节按 2+2+2 换和声，第 53 节 A♭ 到 G，结尾为回接准备。
- 仅用 BV1cA4y1o7TW 的 P1，cid 737577677，解码 4,536,320 帧，44.1 kHz 双声道，102.8644 s。原声轨保留头尾，预留 3 dB 峰值余量。参考资料见 [来源表](skills/fretglass/references/sources.md)。
- 53 个教学小节、12 段，按四分音符约 93、每小节六个八分音符划分。钢琴是两手可达的 415 音缩编，手别、时值、踏板、和声都含推测。第 4、28、45 节未保留明确的新钢琴起音，不能拿分轨残响当新落键。第 51–52 节第三个和弦也需显示。鼓转写 491 击，镲片与沙锤难区分，点大小代表模型激活，不能当录音实际力度。节奏吉他 236 组 662 音，339 音多路支持较强，323 音标为 provisional，指法为标准调弦建议，无法确认具体琴种或真人手指。
- 待核对先看 0–10、45–50、60–65、70–75 秒。对照混音和分离轨，警惕把吉他和弦重复算成钢琴。原声六轨依赖本机缓存，不在 Git 中。不要从 P2、其它改编或节拍模板补音。

## 重建与验证

仅在素材变更时重跑。模型目录及下载说明见 MODEL-TRACK.md、各脚本开头。只有网页和绘图变化时从构建开始，无需重跑转谱。

```powershell
Set-Location -LiteralPath 'D:\项目库\1. Tool\FretGlass'
$amt = '..\hotel-california-chord-trainer\backend\.venv\Scripts\python.exe'
$audio = '.\.local-work\audio\Scripts\python.exe'
& $amt -B luft_audio.py
& $amt -B poet_review.py luft
& $audio -B ensemble_models.py luft
& $amt -B luft_guitar.py
& $audio -B luft_score.py
& $audio -B classical_stems.py luft
node build.cjs
node handoff.cjs --test
python -B -X utf8 skills/fretglass/scripts/run.py golden --brief
```

- `luft_audio.py --check-only` 可核验六轨 WAV/MP3 同长度。若音轨失效，先看 48631 的进程命令行、计划任务 FretGlass Service 的工作目录与 server.cjs 白名单，再看 .local-work/luft、.local-work/hands/luft。修改服务端才需要重启。
- 构建后只提交 player.portable.js，不要提交含本地媒体的 player.js、源音频、模型、分析缓存和日志。项目脚本复用现有模型，不能直接将本曲固定和弦、音色判断或时间点迁移到新曲。
