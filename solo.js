// iOS/iPadOS: routing an <audio> element through createMediaElementSource makes AVFoundation resample it
// quickly (crackle, worse at non-1x rates) and the playbackRate update pauses the stream. Let the element
// play straight to the output there; desktop keeps the analyser graph.
const appleMobile=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
// Tablets show the hand-isolation buttons inside the transport bar, where the shorter labels fit.
const compactLabels=matchMedia('(hover:none) and (pointer:coarse)').matches
// Fixed attenuation only for recordings whose decoded samples crossed full
// scale. Keep the same trim in C and the original key. No dynamics processing.
const recordingTrimDb=new Map([
 ['sloboogie',2.7],['seria-gate-new',1.8],['hanamizuki-ac',1.4],
 ['sweet-memories',1.6],['eyes-nose-lips',1.1]
])
function musicAudio(src){
 const a=src?new Audio(src):new Audio()
 const take=typeof src==='string'&&/^\.local-work\/([^/]+)\/(?:performance\.m4a|piano-c\.mp3)$/.exec(src)
 if(take&&recordingTrimDb.has(take[1]))a.volume=10**(-recordingTrimDb.get(take[1])/20)
 a.preservesPitch=true
 if('webkitPreservesPitch' in a)a.webkitPreservesPitch=true
 return a
}
let backing=musicAudio('red-swan.mp3')
let red=false
let hotel=false
let soloOffset=0   // solo songs: player t=0 maps to this second in the source recording
import hotelLeadData from './hotel-lead.json'
let recording=false
let recordingSong='small'   // 'small' (Small Happiness) or 'first' (First Love 弹唱); recording path for hands/audio
let heardHand=null,priorMix=0
const isolation=document.getElementById('isolation')
let pitchMode=false
function stemAudio(id){
 if(!tracks.has(id)){
  if(tracks.size>=6){
   for(const [key,a] of tracks)if(a!==backing){tracks.delete(key);break}
  }
  tracks.set(id,new Audio(window.localHands?.[id]||'.local-work/hands/'+id+'.mp3'))
 }
 return tracks.get(id)
}
isolation.onchange=()=>{if(handTrack){backing.pause();routeHands();jump(t)}}
function setListening(hand){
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
 handTrack=false
 const h=heardHand??(ui.solo.selectedIndex?ui.solo.selectedIndex-1:null)
 const supported=piano&&!rightHandDemo()&&!moonPart()&&(recording||ensemble)
 ui.splitBy.hidden=!supported||!!ui.solo.selectedIndex
 const pitch=!ui.splitBy.hidden&&ui.splitBy.value==='pitch'
 pitchMode=pitch
 isolation.hidden=!supported||h===null
 const titles=pitch?(compactLabels?['全音区','低音','高音']:['听全音区','只听低音','只听高音']):(compactLabels?['双手','左手','右手']:['听双手','只听左手','只听右手'])
 Array.from(ui.listenHands.children).forEach((button,i)=>button.textContent=titles[i])
 const stemId=side=>(recording?recordingSong:'lilac')+'/'+(pitch?['low','high']:['left','right'])[side]+isolation.value+(inC?'-c':'')
 const id=supported&&h!==null?stemId(h):null
 ui.layer.disabled=!!id
 ui.handSource.textContent=''
 if(!piano)return
 if(isLuft())syncLuftSource(h)
 ui.mix.options[0].text=recordingLabel()
 if(id){
  backing.pause()
  backing=stemAudio(id)
  backing.preservesPitch=true
  if('webkitPreservesPitch' in backing)backing.webkitPreservesPitch=true
  handTrack=true
  ui.handSource.textContent=(inC?'移调 · ':'')+(ensemble?'钢琴分轨再分离':isForest()?'去人声伴奏估算':'原录音分离')+' · '+(pitch?(h?'高音':'低音'):(h?'右手':'左手'))
  if(recording)ui.mix.options[0].text=isDateSong()?'钢琴分手 · 估算':'原声分离'
 }else if(recording)backing=pianoRecording()
 else if(ensemble&&ui.layer.value!=='score')backing=musicAudio(bandFile(ui.layer.value+'.mp3'))
 else if(h!==null)ui.handSource.textContent='无原录音 · 钢琴采样'
}
const original=()=>handTrack|| (ensemble?ensembleAudio():(red||hotel)?ui.mix.selectedIndex!==1:recording&&piano&&!ui.solo.selectedIndex&&((ui.mix.selectedIndex===0&&(!inC||!!classic()?.recording))||ui.mix.selectedIndex===3||(isForest()||isDateSong())&&ui.mix.selectedIndex===2))
function selectAudio(isPiano,song='small'){
 setListening(null)
 recording=isPiano;recordingSong=song;keyModules=[];shiftUpTritone=isPiano&&song==='first'
 const single=!isPiano&&hotel&&videoSolo
 ui.mix.options[0].text=single?'主奏分轨':'原声'
 backing.pause()
 ui.mix.selectedIndex=0
 ui.mix.options[3].hidden=true
 ui.mix.options[2].hidden=single||isPiano&&!isForest()&&song!=='date'
 ui.mix.options[2].text=song==='date'?'钢琴分离 · 估算':isForest()?'去人声伴奏':'吉他分轨'
 backing=isPiano?pianoRecording():musicAudio(hotel?hotelAudioFile():'red-swan.mp3')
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
 stop();red=true;hotel=false;soloOffset=156;selectAudio(false)
 const notes=phrases.flatMap((rows,i)=>rows.map(([sec,m])=>{
  const s=m>=79?1:m>=74?2:3
  return {m,t:sec-156,s,f:m-[0,64,59,55][s],bar:i+1}
 }))
 notes.forEach((n,i)=>n.e=notes[i+1]?.t??lead.duration)
 parts=[{notes,name:'主音',tuning:[64,59,55,50,45,40]}]
 retime();track.replaceChildren(new Option('主音吉他','0'))
 ui.mix.hidden=false;ui.song.textContent='Red Swan · YOSHIKI feat. HYDE'
 ui.status.textContent='02:36 – 03:08　首调 1 = A♭ · 主奏听辨　弦品与泛音奏法为建议，问号处待复核'
 mode.selectedIndex=0;ui.solo.selectedIndex=0;setup()
}
ui.red.onclick=openRed
function openHotel(video=true){
 leaveCourse()
 stop();hotel=true;red=false;useHotelEdition(video);soloOffset=video?0:258.8;selectAudio(false)
 parts=[{isHotel:true,notes:hotelNotes(),name:video?'主奏吉他':'双吉他',markers:hotelMarkers}]
 track.replaceChildren(new Option(video?'主奏吉他':'主奏与和声','0'))
 ui.mix.hidden=false;ui.song.textContent='Hotel California · Eagles（尾奏 solo）'
 ui.status.textContent=video?'视频单吉他 · 74 BPM · 4/4 · 首调 1 = D　主奏分轨为录音提取，问号处待复核':'04:19 – 06:07　B 小调 · 首调 1 = B · 第 25 小节起分听谱音，和声与奏法为听辨编配'
 mode.selectedIndex=0;ui.solo.selectedIndex=0;setup()
}
ui.hotelSolo.onclick=()=>openHotel()
ui.hotelEdition.onchange=()=>openHotel(ui.hotelEdition.value==='video')
ui.mix.onchange=()=>{
 if(hotel&&ui.mix.selectedIndex!==1){hotelVoice=-1;paintHotelVoice()}
 backing.pause();if(red)backing=musicAudio(ui.mix.selectedIndex===2?'lead.mp3':'red-swan.mp3');else if(hotel)backing=musicAudio(hotelAudioFile());else if(recording&&piano)backing=pianoRecording();jump(t)}
function syncAudio(){
 if(!original())return
 backing.playbackRate=+ui.speed.value
 backing.currentTime=t
 const source=backing
 if(playing){
  source.muted=false
  if(!appleMobile&&(location.protocol!=='file:'||source.src.startsWith('data:'))&&!source.bus){
   try{
    source.bus=ctx.createMediaElementSource(source)
    source.bus.connect(levelNode)
   }catch(e){console.warn('Direct playback',e)}
  }
 }
 if(playing)source.play().catch(e=>{
  if(source!==backing||!playing||!original()||e.name==='AbortError')return
  if(handTrack){
   stop();tracks.clear()
   ui.handSource.textContent='分离录音加载失败，请切回双手'
   return
  }
  if(isLuft()){stop();ui.status.textContent='分轨未加载，请检查本机音轨或切回旧版原曲合奏';return}
  source.pause();if(ensemble)ui.layer.value="score";ui.mix.selectedIndex=1
  ui.status.textContent='原声不可用，已切换到谱音对照'
  jump(t)
 })
}
window.__fretAudio=()=>({graph:!!backing.bus,rate:backing.playbackRate,pitch:!!backing.preservesPitch,src:(backing.currentSrc||backing.src||'').split('/').slice(-3).join('/')})
window.__fretHotel=()=>({
 hotel,video:hotel&&videoSolo,end,voice:hotelVoice,time:t,bar:hotel?hotelBar(t)+1:null,loop:[A,B],
 rows:hotel?parts[0].notes.length:null,bends:hotel?parts[0].notes.filter(n=>n.bend).length:null,
 notes:hotel?frames[index].ns.filter(n=>n.t<=t&&t<n.e&&hotelAudible(n)):[]
})
