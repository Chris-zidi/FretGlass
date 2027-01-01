# FretGlass · 透明琴房

[其他助手的练习谱复核与接力命令](skills/fretglass/references/inherited-piano.md) 包含逐曲秒数与复听建议。

钢琴录音转练习谱请先看 [不乱加音与易学分手](skills/fretglass/references/simple-piano.md)，内含可复制的接手提示词和 Blue Hour 反例。用 `node simplecheck.cjs` 验证，再执行 `node quality.cjs blue-hour`。

**AI 接手**　[复制通用或专项提示词](skills/fretglass/references/prompts.md) · [当前进度与下一步](HANDOFF.md) · [从素材到验收](skills/fretglass/references/from-zero.md)

[鲁夫特空港 · 弹唱整扫](http://127.0.0.1:48631/?song=luft&view=guitar&bar=1&listen=guide) · [半透明手型与实弹估计](http://127.0.0.1:48631/?song=luft&view=guitar&mode=partial&bar=1) · [整扫到双音的复用方法](skills/fretglass/references/guitar-board.md)。有 Node.js 即可用 `node gripaudit.cjs` 核手型，实页验收用 `node gripcheck.cjs`。

[鲁夫特手型外音 · 逐音练习](http://127.0.0.1:48631/?song=luft&view=guitar&outside=2)　从原和弦伸指再回位，或跟上一拨连弹。可听单音、循环分轨、查看存疑原因。复核步骤见 [手型外音](skills/fretglass/references/guitar-board.md)。

只有 Git 仓库和 Node.js 时，先用 `node takeaudit.cjs` 核对萨蒂两版谱面与分手记录。原始音视频、模型和本机试听缓存不在仓库里。

本地运行的钢琴 / 吉他练习器。在浏览器里打开即可使用：本地读谱、本地合成发声，不需要联网，也不会上传任何数据。

- **钢琴**：五线谱与首调 / 音名逐音对照、3D 钢琴键盘、MIDI 学习模式（弹对变绿、弹错变红）、和弦虚线框与高亮、分手试听、倍速、AB 循环、底部上拉赏析卡片（带小节跳转）。
- **吉他**：固定指板与 TAB 跟练、把位提示、慢练模进。
- 支持导入 MIDI / MusicXML / Guitar Pro，也支持 Web MIDI 键盘实时输入。

## 快速开始

环境要求：Node.js 18 及以上（开发时使用 v24），以及可用的 Chrome（仅回归脚本需要）。

```bash
npm ci          # 或 npm install
node build.cjs  # 将源码打包为 player.js / player.portable.js
node server.cjs # 启动本地服务，默认端口 48631
```

- 电脑浏览器打开 <http://127.0.0.1:48631/>。
- 同一 Wi‑Fi 下的 iPad / 平板打开 `http://<电脑局域网 IP>:48631/`（服务默认监听 `0.0.0.0`，可用环境变量 `HOST`、`PORT` 覆盖）。
- 吉他模式：`http://127.0.0.1:48631/?song=red`。

仓库已包含预构建的 `player.portable.js`（`server.cjs` 会用它响应 `/player.js`），只运行不修改源码时可直接 `node server.cjs`。改动 `*.js` 源码后需要重新执行 `node build.cjs`。

## 目录导览

| 位置 | 作用 |
| --- | --- |
| `index.html` `stage.css` `touch.css` | 页面结构、桌面样式与触屏专属样式（`touch.css` 仅粗指针设备生效） |
| `main.js` | 启动与界面编排、播放栏、场景切换 |
| `score.js` | MIDI / MusicXML / Guitar Pro 导入，时间轴与乐理分析 |
| `piano.js` | 五线谱绘制、音名与首调标注避让、和弦框与亮光动效 |
| `learn.js` | MIDI 学习模式、实时键显、赏析卡片 |
| `band.js` `hands.js` `motion.js` `clock.js` `tone.js` `sampler.js` | 合成音色、分轨、3D 琴键与时钟 |
| `fretboard.js` `fretting.js` `bends.js` `study.js` `solo.js` `motifs.js` | 吉他固定指板、把位、推弦滑音、TAB 与曲目逻辑 |
| `build.cjs` | 用 esbuild 打包生成 `player.js` 与 `player.portable.js` |
| `server.cjs` | 本地静态服务（含按需读取本地音频） |
| `ipadcheck.cjs` `learncheck.cjs` `barcheck.cjs` 等 | Playwright 回归脚本 |
| `HANDOFF.md` `PROGRESS.md` `DESIGN-SYSTEM.md` | 开发交接、进度与设计约定 |
| `skills/fretglass/` | 读谱、制谱与校订的辅助脚本与说明 |

## 未随仓库分发的本地资源

以下内容因体积或版权原因被 `.gitignore` 排除，不包含在本仓库中：

- 原曲与分轨音频：`red-swan.mp3`、`lead.mp3`、`.local-work/` 下的录音、分离音轨与分析缓存。
- 依赖目录 `node_modules/` 与构建产物 `player.js`、`player.web.js`（请按上面的步骤自行生成）。

影响范围：吉他模式的 Red Swan 曲目（`?song=red`）以及依赖本地录音的分手试听 / 原声对照功能需要自备音频；纯谱面浏览、合成音播放、MIDI 学习模式、导入自己的谱子不受影响。

## 回归测试

先启动服务并保持本机 Chrome 可用：

```bash
node server.cjs            # 另开一个终端
node ipadcheck.cjs         # iPad 视口布局、触控尺寸与桌面断言
node learncheck.cjs        # 学习模式、标注无重叠、和弦框与跳转
```

脚本用 `playwright-core` 驱动系统已安装的 Chrome（`channel: 'chrome'`），无需额外下载浏览器内核。

## 说明

- 仓库内的 `service.vbs` 与 Windows 计划任务说明仅适用于 Windows 开机自启场景，其他系统直接运行 `node server.cjs` 即可。
- 第三方字体与组件遵循各自许可，见 `SONIVOX-LICENSE.txt`、`WEBXR-LICENSE.md`。
- 本仓库暂未声明开源许可证。如需转载、分发或用于自己的项目，请先联系作者。
