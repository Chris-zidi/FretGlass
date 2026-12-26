# 固定复用流程
在 FretGlass 项目运行 python -X utf8 skills/fretglass/scripts/run.py 后接下列参数。先查缓存，复核素材版本和时长。新曲不要复用旧曲时间锚。模型更新或 URL 内容变化时应建新版本并保留已校稿。
1. inspect 文件。查来源，版本、调号、实际主音、拍号分开。已有谱先导入，避免不必要分轨。
2. piano 文件调用训练器 piano_amt 产生音符和踏板证据。MIDI 是初稿。难点可用独立 Transkun 复核，不默认双跑。吉他 guitar 文件用 htdemucs_6s、Basic Pitch、BTC，先分离，再核音头与基频、泛音、跨弦、推弦。Red Swan 的 revise_run.py 不能套给新歌。
3. ensemble 文件复用上述结果，核对钢琴分轨与混音，输出独立目录。layers 目录生成 layer-review.csv，逐秒比较 Other 与 Piano 能量及频谱。峰可能是倍频，不能等同于乐器或真实弦乐谱。先听铺底前后，再写独立的配器示范与退出点。
4. compare 配置.json 支持参考 MIDI 或极琴公开播放数据（恒速 4/4），使用配置文件所在目录中的相对路径。例 {"reference":"ref.mid","analysis":"ensemble/analysis.json","boundaries":[0.2,2.1,4.0],"tolerance":0.155}。每小节一个录音秒数，最后追加终止点；先核对反复、延长与空小节。逐音一对一比对，输出 comparison.csv，不自动改谱。Lilac 专用 align_lilac.py 才会使用本机已校时间、两组原始预测与实际钢琴分轨重建本地包。原始预测匹配和筛选后 MIDI 的匹配数不能混用。
5. lesson 视频 --lang ja 先转口播，按讲解/示范/完整演奏取关键帧。检查亮键、手位、板书。钢琴重复同音优先复用手指。吉他练习页按 references/guitar-board.md，琴头朝左，固定品号，指板和 TAB 都以一弦在上，取消模拟手。
6. build 后 stagecheck 验证本机课程，check 做基础回归，wave 检查合成波形。汇报未确认项。只展示摘要、冲突窗口、必要截图，除非用户要求，不打印逐帧、模型日志或大文件。脚本不自动联网找谱或自动发布新课程，检索、标定、编配和最终听辨仍由助手完成。
