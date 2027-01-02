let keyModules=[],shiftUpTritone=false   // recording songs with a modulation: [[seconds, original key pc], ...]
function originalKeyAt(t){
 if(!recording)return Number(ui.tonic.value)
 const key={first:6,forest:1,moonlight:1,bach:bachLive.tonic,genshin:genshinLive.tonic,date:dateLive.tonic,luft:luftLive.tonic}
 let k=takeById(recordingSong)?.tonic??key[recordingSong]??(recordingSong.startsWith('chopin')?3:10)
 for(const [at,v] of keyModules)if(t>=at)k=v
 return k
}
const originalKey=()=>originalKeyAt(0)
const baseKeyAt=t=>recording?originalKeyAt(t):Number(ui.tonic.value)
let inC=false,analysisMode=false
const tonicAt=t=>inC?0:baseKeyAt(t)
const tonic=()=>tonicAt(t)
// A tritone (F#) can move either way to C. First Love's C copy goes up (+6) so its two C#1 notes stay on the 88 keys.
const shiftAt=t=>{if(!inC)return 0;const k=baseKeyAt(t);return k<6?-k:k===6?(shiftUpTritone?6:-6):12-k}
const shift=()=>shiftAt(t)
const sharpKeys=[1,2,4,6,7,9,11],usesSharps=k=>sharpKeys.includes(k)&&!(k===1&&isForest())
const pcLabel=(pc,at=t)=>((usesSharps(tonicAt(at))&&pc!==null&&pc!==undefined)?names:flat)[((pc%12)+12)%12]
const degrees=['1','♭2','2','♭3','3','4','♭5','5','♭6','6','♭7','7']
function roman(root,suffix,key=tonic()){
 const d=(root-key+12)%12
 let base=['I','♭II','II','♭III','III','IV','♭V','V','♭VI','VI','♭VII','VII'][d]
 if(/^m(?!aj)/.test(suffix)||['dim','dim7','m7♭5'].includes(suffix))base=base.toLowerCase()
 return base+({m:'',m7:'7',dim:'°',dim7:'°7','m7♭5':'ø7'}[suffix]??suffix)
}
function functionHint(b){
 const d=(b.root-tonicAt(b.at??t)+12)%12
 if(d===8&&b.suffix==='')return '♭VI 可视为从同主音小调借来，听它回到 I 时的色彩变化。'
 if(d===0&&b.suffix==='')return '主和弦，试着听旋律落回 1 时的稳定感。'
 if(d===7&&['','7'].includes(b.suffix))return '属和弦，留意 7 向 1 解决的倾向。'
 if(d===9&&b.suffix==='m')return '关系小调的主和弦，与 I 共享两个音。'
 if(d===5&&!b.suffix)return '下属和弦，听低音从主音移向 4。'
 return '根音是 '+degrees[d]+' 级，先弹低音，再叠加其余和弦音。'
}
function recordingLabel(){
 if(isDateSong())return '原曲合奏'
 if(classic()?.recording)return moonPart()?'声部分离 · 估算':inC?'移调原声':isGenshin()?'双手常速原声':'全曲原声'
 return recording&&inC?'数字音 · C 调':'原声'
}
function keyUI(){
 if(analysisMode)ui.keyTools.after(ui.barTheory)
 else ui.practice.after(ui.barTheory)
 ui.tonic.hidden=recording||!!classic()
 ui.homeKey.textContent='原调 · '+(isMoon()?'C♯ 小调':recording&&recordingSong==='first'&&keyModules.length?'F♯ → G':flat[originalKey()])
 ui.keyName.textContent='1 = '+pcLabel(tonic())+(shift()?'　'+(shift()>0?'升':'降')+Math.abs(shift())+' 个半音':'')
 ui.homeKey.setAttribute('aria-pressed',!inC)
 ui.cKey.setAttribute('aria-pressed',inC)
 ui.analyzeKey.setAttribute('aria-pressed',analysisMode)
 ui.mix.options[0].text=recordingLabel()
 ui.mix.options[3].hidden=!(recording&&inC&&!classic()?.recording)
 if(ui.mix.selectedIndex===3&&(!recording||!inC))ui.mix.selectedIndex=0
}
// Keeps the key badge in step with a modulation while playing (F# -> G, or +6 -> +5 semitones in C practice).
function keyReadout(){
 if(!ui.keyName)return
 const s=shift(),txt='1 = '+pcLabel(tonic())+(s?'　'+(s>0?'升':'降')+Math.abs(s)+' 个半音':'')
 if(ui.keyName.textContent!==txt)ui.keyName.textContent=txt
}
function keyLabelAll(){
 if(inC)return '1 = C'
 if(recording&&keyModules.length){
  const s=[];for(const [,v] of keyModules){const n=(usesSharps(v)?names:flat)[v];if(!s.includes(n))s.push(n)}
  return '1 = '+s.join(' → ')
 }
 return '1 = '+pcLabel(tonic())
}
function switchKey(next){
 const state={at:t,running:playing,A,B,selectedBars,view,from:ui.barFrom.value,to:ui.barTo.value,a:ui.a.textContent,b:ui.b.textContent}
 stop()
 inC=next
 setup()
 chordLoop=null
 if(recording&&piano&&!handTrack)backing=pianoRecording()  // C 录音 ↔ 原声随调性切换
 A=state.A;B=state.B;selectedBars=state.selectedBars
 ui.a.textContent=state.a;ui.b.textContent=state.b
 ui.barFrom.value=state.from;ui.barTo.value=state.to
 view=state.view;camera();jump(state.at);markRange()
 if(state.running)play.click()
}
function pianoRecording(){
 const take=takeById(recordingSong)?.take
 if(take)return musicAudio('.local-work/'+recordingSong+'/'+(inC?'piano-c.mp3':take.original||'piano.mp3'))
 if(recordingSong==='luft')return musicAudio('.local-work/luft/'+(inC?'piano-c':luftDemo()?'guitar':ui.luftListen.value)+'.mp3')
 if(recordingSong==='date'&&ui.mix.selectedIndex===2)return musicAudio('.local-work/date/isolated.mp3')
 if(recordingSong.startsWith('chopin')||['moonlight','bach','genshin','date'].includes(recordingSong)){
  const part=recordingSong==='moonlight'&&ui.moonLayer.value!=='all'?ui.moonLayer.value:'piano'
  return musicAudio('.local-work/'+recordingSong+'/'+part+(inC?'-c':'')+'.mp3')
 }
 if(isForest())return musicAudio('.local-work/forest/'+(ui.mix.selectedIndex===2?'backing':'piano')+(inC?'-c':'')+'.mp3')
 const first=recordingSong==='first',base=first?'.local-work/first/':'.local-work/'
 const src=first?(inC?base+'piano-c.mp3':base+'piano.mp3'):(inC?(window.localPianoC||base+'piano-c.mp3'):(window.localPiano||base+'piano.mp3'))
 const audio=new Audio(src)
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
