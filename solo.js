let backing=new Audio('red-swan.mp3')
backing.preservesPitch=true
let red=false
let recording=false
let heardHand=null,priorMix=0
const balance=document.getElementById('balanceHands'),isolation=document.getElementById('isolation')
let partner=null,otherId='',baseHand=0,pitchMode=false
function stemAudio(id){
 if(!tracks.has(id)){
  if(tracks.size>=6){
   for(const [key,a] of tracks)if(a!==backing&&a!==partner){tracks.delete(key);break}
  }
  tracks.set(id,new Audio(window.localHands?.[id]||'.local-work/hands/'+id+'.mp3'))
 }
 return tracks.get(id)
}
function stopPartner(){
 partner?.pause()
 partner=null
}
function syncPartner(){
 if(!partner)return
 const a=partner
 a.currentTime=backing.currentTime
 a.playbackRate=backing.playbackRate
 if(!playing)return
 if(!a.bus&&ctx){
  a.bus=ctx.createMediaElementSource(a)
  a.bus.connect(levelNode)
 }
 a.play().catch(e=>{
  if(a===partner&&e.name!=='AbortError'){stop();ui.handSource.textContent='另一轨加载失败'}
 })
}
function updateBlend(){
 const r=+balance.value
 document.getElementById('mixL').textContent=(pitchMode?'低音 ':'左手 ')+(100-r)+'%'
 document.getElementById('mixR').textContent=(pitchMode?'高音 ':'右手 ')+r+'%'
 if(!handTrack)return
 const other=(baseHand?100-r:r)/100
 backing.volume=1-other
 if(other&&!partner){
  partner=stemAudio(otherId)
  partner.volume=other
  syncPartner()
 }else if(partner)partner.volume=other
 if(heardHand!==null){
  for(const b of ui.listenHands.children)b.setAttribute('aria-pressed',String(b.dataset.hand===(r===100?'1':r===0?'0':'mix')))
  const side=pitchMode?['低音','高音']:['左手','右手']
  ui.handSource.textContent=(inC?'移调 · ':'')+(ensemble?'钢琴分轨再分离':'原录音分离')+' · '+(r===0?side[0]:r===100?side[1]:'自调')
 }
}
balance.oninput=()=>{
 if(!handTrack){
  const val=balance.value
  backing.pause()
  setListening(+val>50?1:0)
  balance.value=val
  routeHands()
  jump(t)
 }else updateBlend()
}
isolation.onchange=()=>{
 if(handTrack){backing.pause();routeHands();jump(t)}
 else if(isolation.value)balance.oninput()
}
function setListening(hand){
 stopPartner()
 balance.value=hand===null?50:hand*100
 if(heardHand===null)priorMix=ui.mix.selectedIndex
 heardHand=hand
 ui.mix.options[1].text='谱音对照'
 ui.mix.selectedIndex=hand===null?priorMix:0
 ui.mix.disabled=hand!==null
 for(const button of ui.listenHands.children){
  button.setAttribute('aria-pressed',button.dataset.hand===String(hand??'both'))
 }
}
ui.listenHands.onclick=e=>{
 const value=e.target.dataset.hand
 if(value===undefined)return
 backing.pause()
 setListening(value==='both'?null:Number(value))
 routeHands()
 jump(t)
}
ui.splitBy.onchange=()=>{
 backing.pause()
 routeHands()
 jump(t)
}
let handTrack=false
const tracks=new Map()
function routeHands(){
 stopPartner()
 handTrack=false
 const h=heardHand??(ui.solo.selectedIndex?ui.solo.selectedIndex-1:null)
 const supported=piano&&(recording||ensemble)
 ui.splitBy.hidden=!supported||!!ui.solo.selectedIndex
 const pitch=!ui.splitBy.hidden&&ui.splitBy.value==='pitch'
 pitchMode=pitch
 document.getElementById('stemTools').hidden=!supported
 document.getElementById('blendBar').hidden=!!ui.solo.selectedIndex
 if(ui.solo.selectedIndex)balance.value=h*100
 updateBlend()
 const titles=pitch?['听全音区','只听低音','只听高音']:['听双手','只听左手','只听右手']
 Array.from(ui.listenHands.children).forEach((button,i)=>button.textContent=titles[i])
 const stemId=side=>(recording?'small':'lilac')+'/'+(pitch?['low','high']:['left','right'])[side]+isolation.value+(inC?'-c':'')
 const id=supported&&h!==null?stemId(h):null
 ui.layer.disabled=!!id
 ui.handSource.textContent=''
 if(!piano)return
 ui.mix.options[0].text=recording&&inC?'C 调录音':'原声'
 if(id){
  backing.pause()
  baseHand=h
  otherId=stemId(1-h)
  backing=stemAudio(id)
  backing.preservesPitch=true
  handTrack=true
  ui.handSource.textContent=(inC?'移调 · ':'')+(ensemble?'钢琴分轨再分离':'原录音分离')+' · '+(pitch?(h?'高音':'低音'):(h?'右手':'左手'))
  updateBlend()
  if(recording)ui.mix.options[0].text='原声分离'
 }else if(recording)backing=pianoRecording()
 else if(ensemble&&ui.layer.value!=='score')backing=new Audio(bandFile(ui.layer.value+'.mp3'))
 else if(h!==null)ui.handSource.textContent='无原录音 · 钢琴采样'
}
const original=()=>handTrack|| (ensemble?ensembleAudio():red?ui.mix.selectedIndex!==1:recording&&piano&&!ui.solo.selectedIndex&&ui.mix.selectedIndex===0)
function selectAudio(isPiano){
 setListening(null)
 recording=isPiano
 ui.mix.options[0].text='原声'
 backing.pause()
 ui.mix.selectedIndex=0
 ui.mix.options[2].hidden=isPiano
 backing=isPiano?pianoRecording():new Audio('red-swan.mp3')
}
// Seconds in the supplied mix. Pitches approximate bends by their target.
const phrases=[
 [[156.68,76],[156.94,80],[157.22,79],[157.43,80],[158.36,79],[159.12,80],[159.28,82],[159.73,80]],
 [[161.65,79],[162.71,82],[163.26,80],[163.51,82],[163.74,80],[164.37,82],[164.87,84]],
 [[165.69,77],[166.45,78],[166.84,79],[167.18,78],[167.47,77],[167.78,80],[168.18,79],[168.49,77],[168.72,73],[169.16,75],[169.71,80],[169.98,77],[170.24,82],[170.48,75],[170.73,73],[171.01,77],[171.25,73],[171.48,75]],
 [[171.68,80],[172.65,79],[173.39,82],[174.08,80],[174.94,82],[175.18,80],[175.45,84]],
 [[177.16,75],[177.88,74],[178.43,75],[179.27,77],[179.52,75],[179.96,73],[180.23,84],[180.47,82],[181.17,84],[181.72,85],[182.03,82],[182.36,80],[183.04,75],[183.49,80],[184.17,82],[184.48,79]]
]
function openRed(){
 leaveCourse()
 stop();red=true;selectAudio(false)
 const notes=phrases.flatMap((rows,i)=>rows.map(([sec,m])=>{
  const s=m>=79?1:m>=74?2:3
  return {m,t:sec-156,s,f:m-[0,64,59,55][s],bar:i+1}
 }))
 notes.forEach((n,i)=>n.e=notes[i+1]?.t??29)
 parts=[{notes,name:'主音',tuning:[64,59,55,50,45,40]}]
 retime();track.replaceChildren(new Option('主音吉他','0'))
 ui.mix.hidden=false;ui.song.textContent='Red Swan · YOSHIKI feat. HYDE'
 ui.status.textContent='02:36 – 03:05　分轨听辨初稿　第三、五句有伴奏重叠，推弦按目标音简化'
 mode.selectedIndex=0;ui.solo.selectedIndex=0;setup()
}
ui.red.onclick=openRed
ui.mix.onchange=()=>{backing.pause();if(red)backing=new Audio(ui.mix.selectedIndex===2?'lead.mp3':'red-swan.mp3');jump(t)}
function syncAudio(){
 if(!original())return
 backing.playbackRate=+ui.speed.value
 backing.currentTime=t
 const source=backing
 if(playing){
  source.muted=false
  if((location.protocol!=='file:'||source.src.startsWith('data:'))&&!source.bus){
   try{
    source.bus=ctx.createMediaElementSource(source)
    source.bus.connect(levelNode)
   }catch(e){console.warn('Direct playback',e)}
  }
 }
 syncPartner()
 if(playing)source.play().catch(e=>{
  if(source!==backing||!playing||!original()||e.name==='AbortError')return
  if(handTrack){
   stop();tracks.clear()
   ui.handSource.textContent='分离录音加载失败，请切回双手'
   return
  }
  source.pause();if(ensemble)ui.layer.value="score";ui.mix.selectedIndex=1
  ui.status.textContent='原声不可用，已切换到谱音对照'
  jump(t)
 })
}
