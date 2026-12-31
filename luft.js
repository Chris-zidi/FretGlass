// One timeline for the old P1 recording, the piano, the fretboard and the kit.
const isLuft=()=>classic()===luftLive
let luftMode='piano'
const luftAlt=()=>isLuft()&&luftMode!=='piano'
const luftTabs=ui.luftTools.querySelectorAll('[data-luft]')
function syncLuftMode(){
 const enabled=isLuft(),alt=luftAlt()
 ui.luftTools.hidden=!enabled
 ui.luftStage.hidden=!alt
 document.body.classList.toggle('luftSong',enabled)
 document.body.classList.toggle('luftAlt',alt)
 if(!enabled)return
 for(const btn of luftTabs)btn.setAttribute('aria-pressed',btn.dataset.luft===luftMode)
 // Only the piano has a section-by-section C practice recording.
 if(inC)ui.luftListen.value='piano'
 ui.luftListen.disabled=inC
}
function syncLuftSource(hand){
 ui.luftNote.textContent=hand!=null?'钢琴分手 · 估算':inC?'钢琴移调 · 随转调回到 C':
  luftMode==='guitar'?'标准调弦 · 弦品为建议':luftMode==='drums'?'鼓件与强弱为估计':'分轨与指法为估计'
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
 routeHands()
 jump(at)
}
function stepLuft(direction){
 const notes=luftMode==='guitar'?luftStrokes:luftLive.drums
 const next=direction>0?notes.find(n=>n.t>t+.002):notes.findLast(n=>n.t<t-.002)
 if(next)jump(next.t)
}
ui.luftListen.onchange=()=>listenLuft()
for(const btn of luftTabs)btn.onclick=()=>listenLuft(btn.dataset.luft)
ui.luftSong.onclick=()=>openClassical(luftLive)
