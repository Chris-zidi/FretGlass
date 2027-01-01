// One timeline for the old P1 recording, the piano, the fretboard and the kit.
const isLuft=()=>classic()===luftLive
let luftMode='piano'
const luftAlt=()=>isLuft()&&luftMode!=='piano'
const luftDemo=()=>luftAlt()&&luftMode==='guitar'&&ui.luftListen.value==='guide'
const luftTabs=ui.luftTools.querySelectorAll('[data-luft]')
function syncLuftMode(){
 const enabled=isLuft(),alt=luftAlt()
 ui.luftTools.hidden=!enabled
 ui.luftStage.hidden=!alt
 document.body.classList.toggle('luftSong',enabled)
 document.body.classList.toggle('luftAlt',alt)
 if(!enabled){exitLuftRepeat(false);return}
 ui.luftListen.querySelector('[value=guide]').hidden=luftMode!=='guitar'
 for(const btn of luftTabs)btn.setAttribute('aria-pressed',btn.dataset.luft===luftMode)
 // Only the piano has a section-by-section C practice recording.
 if(inC)ui.luftListen.value='piano'
 ui.luftListen.disabled=inC
}
function syncLuftSource(hand){
 ui.luftNote.textContent=hand!=null?'钢琴分手 · 估算':inC?'钢琴移调 · 随转调回到 C':
  luftDemo()?'练法示范 · 钢弦采样 · 跟随当前谱面':luftMode==='guitar'?(luftExercise==='original'?'分轨扒谱 · 弦品为建议':'想听当前弹法，在“听”里选练法示范'):luftMode==='drums'?'鼓件与强弱为估计':'分轨与指法为估计'
}
function listenLuft(mode){
 if(!isLuft())return
 if(luftRepeat){exitLuftRepeat(false);resetLoop()}
 if(learn.on)learnExit()
 const at=t
 backing.pause()
 setListening(null)
 ui.mix.selectedIndex=0
 if(mode){
  luftMode=mode
  ui.luftListen.value=mode
  if(inC&&luftAlt()){switchKey(false);return}
 }
 syncLuftMode()
 if(luftDemo())ui.mix.selectedIndex=1
 routeHands()
 jump(at)
}
function stepLuft(direction){
 const notes=luftMode==='guitar'?luftAttacks():luftLive.drums
 const next=direction>0?notes.find(n=>n.t>t+.002):notes.findLast(n=>n.t<t-.002)
 if(next)jump(next.t)
}
ui.luftListen.onchange=()=>listenLuft()
for(const btn of luftTabs)btn.onclick=()=>listenLuft(btn.dataset.luft)
ui.luftSong.onclick=()=>openClassical(luftLive)

// Use the existing device clock, tempo control and loop boundaries. A downstroke
// touches consecutive strings slightly later, unlike a simultaneous pinch.
function playLuftStroke(group){
 const full=luftTrack()==='full'
 for(const [i,n] of group.notes.entries()){
  const from=Math.max(offset,n.t)
  const start=origin+(from-offset)/rate+(full?i*.009:0)
  const until=origin+(Math.min(n.e,B||end)-offset)/rate
  if(start>=until||ctx.currentTime>=until)continue
  sampledSonivox(n,start,until,true)
 }
}

// Audition an off-shape note with a bit of context on each side. The old loop,
// source and tempo belong to the player and are restored when the drill ends.
let luftRepeat=null
function exitLuftRepeat(restore=true){
 const saved=luftRepeat
 if(!saved)return
 luftRepeat=null
 ui.speed.value=saved.speed
 ui.speed.setAttribute('aria-valuetext',(+saved.speed).toFixed(2)+'×')
 document.getElementById('normalRate').textContent=(+saved.speed).toFixed(2)+'×'
 if(!isLuft()||luftMode!=='guitar')return
 if(restore){
  A=saved.a;B=saved.b;selectedBars=saved.range
  ui.a.textContent=saved.labelA;ui.b.textContent=saved.labelB
  ui.luftListen.value=saved.audio
  listenLuft()
 }else if(original())applyRate()
}
function chooseOutside(id){
 const target=luftLessons.entries[id]
 if(!target||!luftPane?.gx)return
 luftPane.gx.id=id
 luftPane.stamp=''
 if(luftRepeat){repeatOutside(id,true);return}
 jump(target.n.t)
}
function repeatOutside(id,replace=false){
 if(luftRepeat&&!replace){
  const {at,running}=luftRepeat
  if(!running&&playing)stop()
  t=at
  exitLuftRepeat()
  if(running&&!playing)play.click()
  return
 }
 if(!luftRepeat){
  const saved={at:t,running:playing,a:A,b:B,range:selectedBars,labelA:ui.a.textContent,labelB:ui.b.textContent,
   speed:ui.speed.value,audio:ui.luftListen.value}
  resetLoop()
  ui.luftListen.value='guitar'
  listenLuft()
  luftRepeat=saved
 }
 const target=luftLessons.entries[id]
 luftRepeat.id=id
 A=Math.max(0,target.n.t-.56)
 B=Math.min(end,target.n.e+.6)
 ui.a.textContent='A '+A.toFixed(2);ui.b.textContent='B '+B.toFixed(2)
 ui.speed.value='.65'
 changeRate(0)
 jump(A)
 if(!playing)play.click()
}

// Reference pitch only, never described as an isolated stem note.
function previewLuftNote(note){
 if(playing){stop();update(true)}
 prepareAudio()
 mute()
 const start=ctx.currentTime+.015
 sampledSonivox(note,start,start+.75,true)
}
