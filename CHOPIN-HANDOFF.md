# 肖邦降 E 大调夜曲 · 开端与接力

- 来源为用户指定的 [B 站 BV1hF4m1A7Hi](https://www.bilibili.com/video/BV1hF4m1A7Hi/)。仅使用公开音轨，材料留在本机，不读取登录信息。
- 工作目录 `D:\项目库\1. Tool\FretGlass`。音频、日志与试弹 MIDI 放在 `.local-work/chopin/`，转谱缓存见 `.local-work/jobs/`。
- 公开音频的复现命令如下，已有文件应先核对，不重复下载。

```powershell
New-Item -ItemType Directory -Force .local-work/chopin
yt-dlp --ignore-config --no-playlist --no-progress --write-info-json -f "ba[ext=m4a]/ba/b" -o ".local-work/chopin/source.%(ext)s" "https://www.bilibili.com/video/BV1hF4m1A7Hi/"
```

## 2026-12-27 15:15 · 开头已核验（双模型互校通过）

- **视频身份**：《【搬运】肖邦〈降E大调夜曲〉钢琴教学》（UP主 打球一般菜弹琴不说爱，2024-04-18，搬运自 YouTube），全长 2672.69 s ≈ 44.5 分钟的**教学视频**，全程边讲边弹；不是单一演奏录音，**不能整曲直转**。
- **素材**：`source.m4a`（AAC 44.1k 立体声）→ `source.wav`（11025 Hz mono，供分析）；结构扫描 `scan5s.json`；开头切片 `opening.wav`（0–34 s）。
- **开头结构**（5 s 粒度能量/平坦度扫描 + 2 s 细查）：0–32 s 为**纯钢琴示范**（谱平坦度 0.0001–0.0009，无语音）；~33 s 起进入讲解；54–60 s 又有纯弹段；104–110 s 静默。0.63 s 处第一个音起，**开头几乎无静音**。
- **曲子与版本**：0–32 s 是 Op.9 No.2 主题示范。第一组起音：**B♭4@0.69 s（经过音）→ G5@1.48 s（第 1 小节强拍长音）**，左手 E♭ 大调宽琶音（E♭2@1.51 → G3/E♭4@2.16）。旋律轮廓 B♭4→G5→F5→G5→F5→E♭5→D5→C5→B4→C5，与 Op.9 No.2 主部一致。
- **两次转谱互校**（`dual-opening.json` / `bp-opening.json`）：
  - piano_amt（trainer venv，note_F1=0.9677 模型）：238 音 + 27 踏板。
  - basic_pitch（melody 通道）：48 音（旋律线）。
  - 命中率：bp 48 音中 **46 个（95.8%）与 piano_amt 在 ±80 ms 同音高命中**；左手琶音两模型一致。互校通过，开头数据可信。
- **下一步**（接手从这里继续）：
  1. 定切谱窗口：先用 0–32 s 的示范段做第一条目视谱（速度 ~76 BPM 12/8，待按小节起点拟合，**勿套其他录音**）。
  2. 全曲讲解段里应该有分段慢练示范，需要按 5 s 扫描 + 语音检测切出每段的纯弹窗口再转谱。
  3. 接入页面：仿 `forest.js`/`forest_score.py` 模式（编配表 + free-time ORNAMENTS + `*_audio.py --hands`），入口 `?song=chopin`，复用 dual → preflight → 原调/首调键盘验收。
  4. `melody.transcribe` 一次只出旋律线，全曲转谱用 piano_amt 为主、basic_pitch 旋律线做交叉验证。

