// 森の小さなレストラン · BV1rm421W7jp. Bar starts follow this recording, including the rubato coda.
import forestNotes from './forest.json'
import forestMap from './forest-map.json'
const isForest=()=>recording&&recordingSong==='forest'
const forestEnd=153.173
const forestSections=forestMap.sections
const forestTimes=forestMap.bars.map(b=>b.at)
const forestAdapted=new Set(forestNotes.filter(n=>n.adapted).map(n=>n.bar))
const forestBeats=[...ui.forestBeat.children]
const forestSectionAt=bar=>forestSections.findLastIndex(s=>s.bar<=bar)
const trackGrid=()=>ensemble?lilacGrid:isForest()?forestTimes:classic()?.starts??null
const nextGridTime=bar=>trackGrid()?.[bar-(classic()?.first??1)+1]??(isForest()?149.8:end)
let forestShown=''
function forestHarmony(b){
 const p=parseChord(forestMap.bars[b.bar-1].name)
 b.root=(p.root+shiftAt(b.at)+12)%12
 b.suffix=p.suffix;b.name=flat[b.root]+p.suffix
 b.degree=roman(b.root,p.suffix,tonicAt(b.at))
 b.source='和弦参考与录音比对'
 b.text=p.raw==='Bb7'?'副属七和弦，听升 1 向 2 解决。':p.raw==='Eb7'?'副属七和弦，听升 4 向 5 解决。':functionHint(b)
 if(forestAdapted.has(b.bar))b.text+=' 本小节含伴奏编配音。'
}
function forestSync(bar){
 const i=forestSectionAt(bar),section=forestSections[i]
 const start=forestTimes[bar-1],span=nextGridTime(bar)-start
 const now=Math.min(6,Math.floor((t-start)*6/span))
 const stamp=[i,bar,inC].join('-')
 if(forestBeats[now]!==ui.forestBeat.querySelector('.on'))forestBeats.forEach((el,j)=>el.classList.toggle('on',now===j))
 if(stamp===forestShown)return
 forestShown=stamp
 ui.forestPart.selectedIndex=i
 const tips={25:'高音 A♭5 之后，左手接中间的 A♭3 和 D4。先用半速分手练。',47:'先弹上方两个音，左手穿插 C4，右手回到 E♭5。',62:'让低音先走，再从低到高滚奏，听每一层怎样叠起来。'}
 // Musical spelling and octave numbers change at the B/C boundary.
 const cTips={25:'高音 G5 之后，左手接中间的 G3 和 C♯4。先用半速分手练。',47:'先弹上方两个音，左手穿插 B3，右手回到 D5。'}
 const cSections={21:'先听右手高音。第 25 小节 A7 里的 C♯ 上行到 Dm 的 D。',61:'从这里跟随录音伸缩节拍。低音从 F 到 F♯，再到 G，听 D7 推向 G7。'}
 const hint=section.hint.replace(/Db|Gb|Eb|Ab|Bb/g,s=>flat[(chordPc(s)+shift()+12)%12])
 ui.forestHint.textContent=inC?'C 调 · '+(cTips[bar]||tips[bar]||cSections[section.bar]||hint):(tips[bar]||hint)
}
ui.forestPart.replaceChildren(...forestSections.map(s=>new Option('第 '+s.bar+' 小节 · '+s.title,s.bar)))
ui.forestPart.onchange=()=>{resetLoop();jump(forestTimes[+ui.forestPart.value-1])}
ui.forestLoop.onclick=()=>{
 const i=ui.forestPart.selectedIndex
 repeatBars(forestSections[i].bar,(forestSections[i+1]?.bar??69)-1)
}
ui.forestSong.onclick=()=>{
 leaveCourse();stop();red=false;inC=analysisMode=false
 selectAudio(true,'forest')
 ui.solo.selectedIndex=0;mode.selectedIndex=1
 parts=[{notes:forestNotes,name:'钢琴伴奏'}];track.replaceChildren(new Option('钢琴伴奏','0'))
 ui.song.textContent='森林小屋 · 森の小さなレストラン'
 ui.status.textContent='6/8 · 弹唱伴奏练习 · 分轨转写与编配 · '+forestNotes.filter(n=>n.adapted).length+' 个编配音 · 分手试听为伴奏估算'
 setup()
}
