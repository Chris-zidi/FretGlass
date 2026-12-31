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
 if(!enabled)return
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
