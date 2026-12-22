D:\项目库\1. Tool\FretGlass，桌面 FretGlass 透明琴房.lnk 由 Chrome app 打开 index.html。main.js 是 Three.js 场景，score.js 处理导入、时间轴与乐理。npm ci 后 node build.cjs 生成 player.js，保留 Hands.mid 供打包。先 node check.cjs 再打开快捷方式核对。保留本地读谱、原谱和推断区分。待做见 PROGRESS.md。

新版默认入口为 solo.js 的 openRed，依赖本地 red-swan.mp3（未纳入 Git，原 WAV 从 156 秒截 29 秒，192 kbps）。fretting.js 负责把位和连续插值。node build.cjs 后 node look.cjs 查看默认曲目，再 node check.cjs 检查导入。缺少音频可选谱音对照。
六线谱跟练版以 study.js 绘制 TAB 和把位。align.py 用 numpy 和 ffmpeg 从本地 MP3 生成 timing.json，旧时间保留在 solo.js。tone.js 为本机文件 A/B。node build.cjs 后 node look.cjs，node check.cjs。
