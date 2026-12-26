const originalKey=()=>recording?10:Number(ui.tonic.value)
let inC=false,analysisMode=false
const tonic=()=>inC?0:originalKey()
const shift=()=>inC?(originalKey()<=6?-originalKey():12-originalKey()):0
const degrees=['1','♭2','2','♭3','3','4','♭5','5','♭6','6','♭7','7']
function roman(root,suffix){
 const d=(root-tonic()+12)%12
 let base=['I','♭II','II','♭III','III','IV','♭V','V','♭VI','VI','♭VII','VII'][d]
 if(['m','m7','dim','dim7','m7♭5'].includes(suffix))base=base.toLowerCase()
 return base+({m:'',m7:'7',dim:'°',dim7:'°7','m7♭5':'ø7'}[suffix]??suffix)
}
function functionHint(b){
 const d=(b.root-tonic()+12)%12
 if(d===8&&b.suffix==='')return '♭VI 可视为从同主音小调借来，听它回到 I 时的色彩变化。'
 if(d===0&&b.suffix==='')return '主和弦，试着听旋律落回 1 时的稳定感。'
 if(d===7&&['','7'].includes(b.suffix))return '属和弦，留意 7 向 1 解决的倾向。'
 if(d===9&&b.suffix==='m')return '关系小调的主和弦，与 I 共享两个音。'
 if(d===5&&!b.suffix)return '下属和弦，听低音从主音移向 4。'
 return '根音是 '+degrees[d]+' 级，先弹低音，再叠加其余和弦音。'
}
function keyUI(){
 if(analysisMode)ui.keyTools.after(ui.barTheory)
 else ui.practice.after(ui.barTheory)
 ui.tonic.hidden=recording
 ui.homeKey.textContent='原调 · '+flat[originalKey()]
 ui.keyName.textContent='1 = '+flat[tonic()]+(shift()?'　'+(shift()>0?'升':'降')+Math.abs(shift())+' 个半音':'')
 ui.homeKey.setAttribute('aria-pressed',!inC)
 ui.cKey.setAttribute('aria-pressed',inC)
 ui.analyzeKey.setAttribute('aria-pressed',analysisMode)
 ui.mix.options[0].text=recording&&inC?'C 调录音':'原声'
}
function switchKey(next){
 const state={at:t,running:playing,A,B,selectedBars,view,from:ui.barFrom.value,to:ui.barTo.value,a:ui.a.textContent,b:ui.b.textContent}
 stop()
 inC=next
 setup()
 A=state.A;B=state.B;selectedBars=state.selectedBars
 ui.a.textContent=state.a;ui.b.textContent=state.b
 ui.barFrom.value=state.from;ui.barTo.value=state.to
 view=state.view;camera();jump(state.at);markRange()
 if(state.running)play.click()
}
function pianoRecording(){
 const audio=new Audio(inC?(window.localPianoC||'.local-work/piano-c.mp3'):(window.localPiano||'.local-work/piano.mp3'))
 audio.preservesPitch=true
 if('webkitPreservesPitch' in audio)audio.webkitPreservesPitch=true
 return audio
}
flat.forEach((name,i)=>ui.tonic.add(new Option('原曲 1='+name,i)))
ui.tonic.onchange=()=>switchKey(false)
ui.homeKey.onclick=()=>switchKey(false)
ui.cKey.onclick=()=>switchKey(true)
ui.analyzeKey.onclick=()=>{
 analysisMode=!analysisMode;keyUI();shownBar=null;highlightBar(frames[index].bar)
}
