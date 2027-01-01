# FretGlass 接手入口

复核其他助手的旧曲先看 [逐曲复核记录](skills/fretglass/references/inherited-piano.md)。

钢琴先读 [不乱加音与易学分手](skills/fretglass/references/simple-piano.md) 并运行 `node simplecheck.cjs`。先低音和旋律，内声逐音说明。四键齐按和突然增密先回听。谱、起落键和分手音频一起验。

1. 先看 [HANDOFF.md](HANDOFF.md) 第一屏，检查当前分支、上次提交和未提交改动。以用户当前指定的曲目、版本、乐器和选段为准。
2. 复制 [标准提示词](skills/fretglass/references/prompts.md) 中的通用段与一段相关任务。详细命令见 [从零到验收](skills/fretglass/references/from-zero.md)。有既有配方先复用，不覆盖原谱或别人的工作。
3. 只有 Git 仓库和 Node.js 时，在仓库根目录执行 `node takeaudit.cjs`。看到 `Satie scores OK` 说明仓库内两版谱与复核记录一致。此项不播放声音。装有本地素材时，再运行 `node handoff.cjs` 和曲目专用检查。
4. 每版录音单独计时。用谱面小节、拍、音高对照指法视频。原录音、识别候选、手型建议、踏板估计分别说明。低音重叠时检查倍频和前一拍余音，证据不足的音保留待核。吉他沿用固定指板与连续 TAB。
5. 改动后验证真实入口和目标操作，更新 HANDOFF、PROGRESS，界面变化同步 DESIGN-SYSTEM。未实测项单列。不要把本机录音、视频、模型、缓存、会话或个人配置提交到仓库。
