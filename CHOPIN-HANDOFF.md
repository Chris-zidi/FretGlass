# 肖邦降 E 大调夜曲 · 开端与接力

- 来源为用户指定的 [B 站 BV1hF4m1A7Hi](https://www.bilibili.com/video/BV1hF4m1A7Hi/)。仅使用公开音轨，材料留在本机，不读取登录信息。
- 工作目录 `D:\项目库\1. Tool\FretGlass`。音频、日志与试弹 MIDI 放在 `.local-work/chopin/`，转谱缓存见 `.local-work/jobs/`。
- [进行中] 先核对视频版本、时长、开头静音与第一组起音，再跑两次钢琴转谱互校。请勿套用另一录音的速度和小节起点。
- 公开音频的复现命令如下，已有文件应先核对，不重复下载。

```powershell
New-Item -ItemType Directory -Force .local-work/chopin
yt-dlp --ignore-config --no-playlist --no-progress --write-info-json -f "ba[ext=m4a]/ba/b" -o ".local-work/chopin/source.%(ext)s" "https://www.bilibili.com/video/BV1hF4m1A7Hi/"
```
