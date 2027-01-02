import {arrange as practiceLayout,groupsOf as layoutGroups} from './piano_layout.cjs'
import {shapePiano,gainOf} from './expression.cjs'
import small from './small.json'
import firstNotes from './first_practice.cjs'
import firstLyrics from './first-lyrics.json'
const FIRST_DURATION=263.018   // audio length of the First Love cover (bars 1-94, 90 bpm)
let parts=[],frames=[],t=0,index=-1,end=0,playing=false,ctx,voices=[],A=0,B=0,last=0
const names='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' '),note=m=>names[m%12]+(Math.floor(m/12)-1)
function parse(bytes,name){
 if(/\.midi?$/i.test(name)){
 const mid=new Midi(bytes)
 const writtenKey=mid.header.keySignatures?.[0]
 const markers=mid.header.meta.filter(m=>m.type==='marker'&&m.text.startsWith('FG-BTC ')).map(m=>{
  const [root,quality='']=m.text.slice(7).split(':')
  const suffix={min:'m',min7:'m7',maj:'',maj7:'maj7',minmaj7:'mMaj7'}[quality]??quality
  return {at:mid.header.ticksToSeconds(m.ticks),name:root==='N'?'—':root+suffix,caption:'BTC 推测',btc:true}
 })
 return mid.tracks.filter(k=>k.notes.length).map((k,i)=>({guitar:k.instrument.family==='guitar',writtenKey,markers,pedals:midiPedals(k),name:k.name||'轨道 '+(i+1),notes:k.notes.map(n=>({m:n.midi,vel:k.instrument.family==='guitar'?undefined:Math.max(1,Math.round(n.velocity*127)),writtenVelocity:k.instrument.family!=='guitar',beats:n.durationTicks/mid.header.ppq,t:n.time,e:n.time+n.duration,bar:Math.floor(n.ticks/(4*mid.header.ppq))+1}))}))
 }
 const score=importer.ScoreLoader.loadScoreFromBytes(bytes)
 let times=[],start=0,bpm=score.tempo||100
 for(let bar of score.masterBars){
 bpm=bar.tempoAutomations[0]?.value||bpm
 times.push({start,step:60/bpm/960})
 start+=bar.calculateDuration()*60/bpm/960
 }
 return score.tracks.map((k,i)=>{
 let notes=[],tuning=k.staves[0].tuning
 k.staves.forEach((st,h)=>st.bars.forEach((bar,j)=>{
 let {start,step}=times[j]
 for(let voice of bar.voices)for(let beat of voice.beats){
 let t=start+beat.playbackStart*step
 for(let n of beat.notes){
 let s=st.tuning.length+1-n.string
 // alphaTab defaults to forte even with no printed dynamics. Treat an
 // unvarying default as unspecified; map non-linear enum values explicitly.
 const dyn=n.dynamics??beat.dynamics
 const vel=[30,40,49,60,70,80,92,105,24,19,14,111,117,124,94,91,86,84,88,95,102,109,98,32,66,99][dyn]
 notes.push({vel:st.tuning.length?undefined:vel,writtenVelocity:!st.tuning.length&&dyn!==5&&Number.isFinite(vel),t,e:t+beat.playbackDuration*step,beats:beat.playbackDuration/960,bend:n.bendPoints?.map(p=>[p.offset/60,p.value/2]),m:n.realValue,bar:j+1,h:k.staves.length>1?h===0?1:0:undefined,s:n.string>0?s:null,f:n.fret,label:beat.chord?.name})
 }
 }
 }))
 return {name:k.name||'声部 '+(i+1),notes,tuning,fifths:k.staves[0].bars[0]?.keySignature}
 }).filter(k=>k.notes.length)
}
function setup(){
 stop();piano=mode.selectedIndex===1
 hotel=!!parts[0]?.isHotel&&!piano
 soloOffset=hotel?(videoSolo?0:258.8):red?156:0
 hotelControls()
 if(!piano)leaveCourse()
 ui.forestTools.hidden=!(piano&&isForest());forestShown=''
 ui.classicalTools.hidden=!classic()
 syncLuftMode()
 if(!classic()?.camera){showFrameStudy(false);ui.frameToggle.setAttribute('aria-pressed','false')}
 if(!piano||ui.solo.selectedIndex)setListening(null)
 ui.listenHands.hidden=!!ui.solo.selectedIndex||!piano||rightHandDemo()
 if(piano){ui.keyTools.append(ui.cameras);keyUI()}
 else ui.stage.prepend(ui.cameras)
 if(recording)ui.mix.hidden=!piano||!!ui.solo.selectedIndex
 routeHands()
 ui.runLoop.hidden=!red;ui.solo.hidden=!piano||rightHandDemo();const part=parts[+track.value]||parts[0]
 let ns=track.value==='all'?parts.flatMap((k,i)=>k.notes.map(n=>({...n,h:parts.length===2?1-i:n.h}))):part.notes.map(n=>({...n}))
 if(piano){
  for(const n of ns)n.h??=Number(n.m>=60)
  if(ns.some(n=>{const m=n.m+shiftAt(n.t);return inC&&(m<21||m>108)})){
   inC=false;keyUI();ui.status.textContent='移调后超出 88 键范围，保留原调'
  }
  for(const n of ns)n.m+=shiftAt(n.t)
 }
 if(isMoon()&&ui.moonLayer.value!=='all'){
  ui.listenHands.hidden=ui.solo.hidden=true
  ns=ns.filter(n=>inMoonLayer(n,ui.moonLayer.value))
  if(ui.moonLayer.value==='arp')for(const n of ns)if(n.arp)Object.assign(n,n.arp,{suggested:null})
 }
 // Imports can contain orchestral stacks. Resolve them before the solo filter.
 if(piano&&!classic()?.take&&!rightHandDemo()){
  const unsafe=layoutGroups(ns).some(g=>[0,1].some(h=>{
   const a=g.filter(n=>n.h===h).map(n=>n.m)
   return a.length>5||(!classic()&&!recording&&a.length&&Math.max(...a)-Math.min(...a)>12)
  }))
  if(unsafe){
   const draft=practiceLayout({notes:ns})
   ns=draft.notes
   ui.status.textContent='双手练习编配 · 保留原始文件 · 合并或省去 '+draft.take.layout.omitted+' 音'
  }
 }
 if(piano)shapePiano(ns,recording?recordingSong:ensemble?'lilac':teaching?'lesson':'import')
 if(piano&&ui.solo.selectedIndex)ns=ns.filter(n=>(n.h??Number(n.m>=60))===ui.solo.selectedIndex-1)
 strings=part.tuning?.length||6
 let tune=part.tuning?.length?part.tuning:[64,59,55,50,45,40]
 ns.sort((a,b)=>a.t-b.t)
 if(!piano){
 let used=new Set(),prev=-1
 ns=ns.filter(n=>{
 if(prev!==n.t){used.clear();prev=n.t}
 if(!n.s){let j=tune.findIndex((m,i)=>!used.has(i)&&m<=n.m&&n.m-m<=24)
 if(j<0)return false
 used.add(j);n.s=j+1;n.f=n.m-tune[j]}
 return n.f>=0&&n.f<=24
 })
 }
 if(!ns.length)throw Error('这个声部没有可显示的音，请切换模式或声部')
 let map=new Map()
 for(let n of ns){
 n.h??=Number(n.m>=60)
 n.t=Math.round(n.t*1000)/1000
 n.e=Math.max(n.e,n.t+(n.dead ? .005 : .03))
 if(!map.has(n.t))map.set(n.t,[])
 map.get(n.t).push(n)
 }
 if(piano){
 const spans=new Map()
 for(let n of ns){let id=n.bar+"-"+n.h;spans.set(id,Math.min(spans.get(id)??108,n.m))}
 for(let hit of map.values())for(let h of [0,1]){
 let g=hit.filter(n=>n.h===h).sort((a,b)=>a.m-b.m)
 let previous=-1
 g.forEach((n,i)=>{let step=Math.max(previous+1,Math.min(5-g.length+i,Math.round((n.m-spans.get(n.bar+"-"+h))*.58)))
 previous=step
 n.finger=h?step+1:5-step})
 }
 }
 if(classic()){
  // A finger can leave before the written voice ends. A re-strike damps the previous voice.
  const next=new Map()
  for(let i=ns.length-1;i>=0;i--){
   const n=ns[i]
   n.soundEnd=Math.min(n.e,next.get(n.m)??Infinity)
   next.set(n.m,n.t)
  }
 }
 let active=[]
 frames=Array.from(map,([at,hit])=>{
 active=active.filter(n=>n.e>at+.005&&!hit.some(k=>piano?k.m===n.m||k.h===n.h&&(k.finger===n.finger||Math.abs(k.m-n.m)>13):k.s===n.s)).concat(hit)
 return {at,hit,ns:active,bar:hit[0].bar}
 })
 // A span with no new attack still occupies a full bar. Interpolate its
 // boundary between surrounding onsets; never synthesize a second attack.
 if(piano)frames=frames.flatMap((f,i,all)=>{
  const prev=all[i-1],gap=prev?f.bar-prev.bar:1
  if(!(gap>1))return [f]
  const empty=Array.from({length:gap-1},(_,j)=>({
   at:prev.at+(j+1)*(f.at-prev.at)/gap,bar:prev.bar+j+1,hit:[],
   ns:prev.ns.filter(n=>(n.touch??n.e)>prev.at+(j+1)*(f.at-prev.at)/gap)
  }))
  return [...empty,f]
 })
 if(piano&&trackGrid()){
  for(const [i,start] of trackGrid().entries()){
   const bar=i+(classic()?.first??1),at=classic()?Math.round(start*1000)/1000:start
   const f=frames.find(f=>f.bar===bar)
   if(!f||f.at>at+.001&&f.hit.length)frames.push({at,hit:[],ns:[],bar})
   else if(!f.hit.length)f.at=at
  }
  frames.sort((a,b)=>a.at-b.at)
 }
 end=red?(ui.version.selectedIndex?29:lead.duration):hotel?hotelDuration():ensemble?ensemble.duration:ns.reduce((a,n)=>Math.max(a,n.e),0);
 if(isForest())end=forestEnd
 if(classic())end=classic().duration
 if(recording&&recordingSong==='first')end=Math.max(end,FIRST_DURATION)
 seek.max=end
 configurePedals(track.value==='all'?parts:[part])
 strip.replaceChildren()
 pageKey='';ui.paper.hidden=!piano;document.body.classList.toggle('keys',piano);ui.show.hidden=false;
 if(piano){ui.virtual.click();focus=-4;rightX=4}
 ui.cameras.hidden=!piano
 ui.left.hidden=rightHandDemo()
 ui.both.textContent=rightHandDemo()?'全键盘':'双手'
 ui.virtual.textContent=piano?'恢复钢琴':'仅看指板'
 if(!piano)planLeft();else analyzeBars()
 resetStudy();build();view=rightHandDemo()?2:piano?0:1;camera();resetLoop();index=-1;jump(hotel?hotelCue():classic()?.recording?Math.max(0,frames[0].at-.35):classic()?.steps?0:frames[0].at);renderAppreciation();learnOnSetup()
}
function identifyChord(pcs){
 let found
 for(let root of pcs)for(let [suffix,ints,desc] of [['',[0,4,7],'大三和弦'],['m',[0,3,7],'小三和弦'],['7',[0,4,7,10],'属七和弦'],['maj7',[0,4,7,11],'大七和弦'],['m7',[0,3,7,10],'小七和弦']]){
 if(pcs.length===ints.length&&ints.every(d=>pcs.includes((root+d)%12)))found=[names[root]+suffix,desc+'，从根音起依次是 '+ints.map(d=>names[(root+d)%12]).join(' · ')+'。根音到三音相距 '+ints[1]+' 个半音。']
 }
 return found
}
function lesson(f){
 let label=f.hit.find(n=>n.label)?.label
 let pcs=[...new Set(f.ns.filter(n=>!n.dead).map(n=>n.m%12))],found=identifyChord(pcs)
 ui.chord.textContent=label||found?.[0]||pcs.map(p=>names[p]).join(' · ')||(f.hit.some(n=>n.dead)?'闷音':'')
 ui.source.textContent=label?'原谱标注':found?'同时发声推测':'当前音组'
 let help=f.ns.length===0?"休止，双手放松。":found?.[1]|| (pcs.length===2?'两音相距 '+Math.abs(f.ns[0].m-f.ns.find(n=>n.m%12!==pcs[0]).m)+' 个半音，先听它们叠在一起的声音。':'先唱出音名，再找到对应位置。')
 if(piano){
 const groups=[0,1].map(h=>f.ns.filter(n=>n.h===h))
 ui.notes.textContent=groups.map((g,h)=>(h?'右手　':'左手　')+(g.map(n=>(n.t<f.at?'保持 ':'按下 ')+flat[n.m%12]+(Math.floor(n.m/12)-1)+(n.finger?'（'+n.finger+'指）':'（需重新分手）')).join('、')||'休息')).join('　　 ')
 const dyadNotes=[1,0].map(h=>({h,ns:f.hit.filter(n=>n.h===h)})).filter(g=>g.ns.length===2).map(g=>handLabel(g.h)+'双音 '+intervalInfo(g.ns[1].m-g.ns[0].m).name)
 if(dyadNotes.length){ui.notes.textContent+='　｜　'+dyadNotes.join(' · ');help='双音音程：'+dyadNotes.join('、')+'。'+help}
 help=(new Set(f.hit.map(n=>n.h)).size===2?'双手同时落键。':f.hit[0]?.h?'右手换音，注意左手的时值。':'左手换音，注意右手的时值。')+help
 }
 ui.info.textContent=hotel&&!piano?hotelHint(hotelBar(t)):red&&!piano?['听 1 下行到 7，向琴头移动一品。','从 2 到 3 相隔两个半音，先慢放听清上行落点。','从高音弦转到低音弦，注意跨弦下行时的消音。','对照第一句，听 1 回到 7，再上行到 2。','先把速度降到一半。对比原声和谱音，留意尾音的滑动。'][f.bar-1]:help
 if(red&&f.hit.some(n=>n.review))ui.info.textContent="听辨候选 · 请用吉他分轨与谱音对照，◀ ▶ 逐音检查。"
}
function mute(){
 cancelScoreStart()
 for(const o of voices)o.release?o.release():o.stop()
 voices=[];midiAllOff()
}
let lyricShown=null
function syncLyric(){
 const on=piano&&recording&&recordingSong==='first'
 if(!on){if(!ui.lyricBar.hidden){ui.lyricBar.hidden=true;lyricShown=null}return}
 if(ui.lyricBar.hidden)ui.lyricBar.hidden=false
 const i=firstLyrics.findIndex(l=>t>=l.start&&t<l.end)
 const key=i>=0?i:(t<firstLyrics[0].start?'pre':'gap')
 if(key===lyricShown)return
 lyricShown=key
 if(i>=0){ui.lyricJp.textContent=firstLyrics[i].jp;ui.lyricCn.textContent=firstLyrics[i].cn;ui.lyricBar.classList.remove('gap')}
 else{ui.lyricJp.textContent=key==='pre'?'♪ 前奏':'♪ 间奏';ui.lyricCn.textContent='';ui.lyricBar.classList.add('gap')}
}
let current=''
function update(force=false){
 if(piano&&!strOpen&&!luftAlt())syncPedal()
 syncLyric()
 let i=frames.findLastIndex(f=>f.at<=t);i=Math.max(0,i)
 let f=frames[i],ns=f.ns.filter(n=>(n.up??n.e)>t&&n.t<=t),key=i+'-'+ns.map(n=>n.m).join()
 if(i!==index||force){
 strip.children[index]?.classList.remove('active');index=i
 let el=strip.children[i];el?.classList.add('active');if(piano&&el)strip.scrollLeft=el.offsetLeft-strip.offsetLeft-strip.clientWidth/2+el.clientWidth/2
 ui.pos.textContent='第 '+f.bar+(red?' 句　':' 小节　')+(i+1)+' / '+frames.length
 
 }
 if(current!==key||force){if(piano)pose(ns);lesson({...f,ns});current=key}
 if(piano){pianoScore();if(isForest())forestSync(f.bar);if(classic())classicSync(f.bar);if(luftAlt())drawLuftView(luftMode,t);if(teaching)syncCourse();if(ensemble)ensembleHint();if(learn.on)learnSync()}else study();seek.value=t;ui.time.textContent=(soloOffset?Math.floor((soloOffset+t)/60)+':'+String(Math.floor((soloOffset+t)%60)).padStart(2,'0')+'　':'')+t.toFixed(1)+' / '+end.toFixed(1)+' s'
}
function jump(at){resetPedalVoice();if(B&&(at<A||at>=B))resetLoop();mute()
 t=Math.max(hotel?hotelPickup:classic()?.steps||classic()?.recording?0:frames[0].at,at)
 if(hotel&&hotelVoice>=0&&t<hotelStarts[24]){hotelVoice=-1;paintHotelVoice()}
 if(playing&&!original())startScore(t);syncAudio();last=performance.now();update(true)}
function stop(){resetPedalVoice();backing.pause();playing=false;play.textContent='▶ 播放';mute()}
function prepareAudio(){
 if(!ctx||ctx.state==='closed')ctx=new AudioContext()
 if(!levelNode||levelNode.context!==ctx){levelNode=ctx.createAnalyser();levelNode.fftSize=1024;levelNode.connect(ctx.destination)}
 ctx.resume().catch(()=>{if(!original()){stop();ui.status.textContent='音频设备未就绪，请重新点击播放'}})
}
play.onclick=()=>{
 if(learn.on)learnExit()
 if(playing){stop();update(true);return}
 prepareAudio()
 playing=true;play.textContent='Ⅱ 暂停';resetChordFx();jump(t>=end||B&&t>=B?A:t)
}
seek.oninput=()=>jump(+seek.value)
// ±3 s stepping: ArrowLeft / ArrowRight on desktop, small side buttons on touch devices.
const SEEK_STEP=3
function seekBy(delta){
 if(!frames.length)return
 jump(Math.min(end,Math.max(0,t)+delta))
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
 if(e.target.closest?.('input,select,textarea,[contenteditable]'))return
 e.preventDefault()
 seekBy(e.key==='ArrowLeft'?-SEEK_STEP:SEEK_STEP)
})
for(const [id,dir] of [['seekBack',-SEEK_STEP],['seekFwd',SEEK_STEP]])document.getElementById(id)?.addEventListener('click',()=>seekBy(dir))
// Touch: double-tap empty areas (stage, notes, page background) to toggle playback; controls keep their own taps.
let tapAt=0,tapX=0,tapY=0,tapDown=null
const tapControls='button,select,input,label,a,summary,details,#bars,#paper,#timeline,#neck,#film,video,audio'
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||learn.on)return
 tapDown=e.target.closest(tapControls)||document.body.classList.contains('show')?null:{x:e.clientX,y:e.clientY}
},{passive:true})
document.addEventListener('pointerup',e=>{
 const down=tapDown;tapDown=null
 if(e.pointerType!=='touch'||!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>14)return
 const now=performance.now()
 if(now-tapAt<340&&Math.hypot(e.clientX-tapX,e.clientY-tapY)<40){tapAt=0;play.click()}
 else{tapAt=now;tapX=e.clientX;tapY=e.clientY}
},{passive:true})
ui.speed.value='1'
let rateTimer=0
function applyRate(){
 clearTimeout(rateTimer);rateTimer=0
 if(original())backing.playbackRate=+ui.speed.value
}
function changeRate(step){
 if(step)ui.speed.stepUp(step)
 const label=Number(ui.speed.value).toFixed(2)+'×'
 document.getElementById('normalRate').textContent=label
 ui.speed.setAttribute('aria-valuetext',label)
 if(original()){
  // iOS pauses briefly on every rate write, so while playing only the latest slider value is applied.
  if(step||!playing)applyRate()
  else{clearTimeout(rateTimer);rateTimer=setTimeout(applyRate,160)}
 }else if(playing)jump(t)
}
ui.speed.oninput=()=>changeRate(0)
ui.speed.onchange=()=>{if(original())applyRate()}
document.getElementById('normalRate').onclick=()=>{ui.speed.value=1;applyRate();const l='1.00×';document.getElementById('normalRate').textContent=l;ui.speed.setAttribute('aria-valuetext',l)}
document.getElementById('normalRate').onclick=()=>{ui.speed.value=1;changeRate(0)}
ui.slower.onclick=()=>changeRate(-1)
ui.faster.onclick=()=>changeRate(1)
ui.prev.onclick=()=>{if(luftAlt())stepLuft(-1);else if(strOpen)jump(strNotes().findLast(n=>n.t<t-.002)?.t??strNotes()[0].t);else if(learn.on)learnNav(-1);else jump(frames[Math.max(0,index-1)].at)}
ui.next.onclick=()=>{if(luftAlt())stepLuft(1);else if(strOpen)ui.nextPart.click();else if(learn.on)learnNav(1);else jump(frames[Math.min(index+1,frames.length-1)].at)}
function resetLoop(){if(luftRepeat)exitLuftRepeat(false);selectedBars=null;chordLoop=null;A=B=0;ui.a.textContent='A';ui.b.textContent='B';markRange()}
ui.clear.onclick=()=>{resetLoop();if(playing&&!original())jump(t)}
ui.a.onclick=()=>{resetLoop();A=frames[index].at;ui.a.textContent='A '+A.toFixed(2)}
ui.b.onclick=()=>{let x=frames[index+1]?.at??end;if(x>A){B=x;ui.b.textContent='B '+B.toFixed(2);jump(A)}}
function tick(now){
 requestAnimationFrame(tick)
 if(playing&&!pianoPending){t=original()?backing.currentTime:audible();last=now;if(B&&(t>=B||original()&&backing.ended))jump(A);else{if(t>=end||original()&&backing.ended){stop();t=end}update()}}
 syncFilm()
 if(piano&&!luftAlt()){if(strOpen)strTick();else{presentHands();r.render(world,cam)}}
 readLevel()
}
function load(bytes,name){
 leaveCourse()
 let input=parse(bytes,name)
 if(!input.length)throw Error('没有找到音符')
 setListening(null);ui.status.textContent='';ui.solo.selectedIndex=0;red=false;recording=false;inC=analysisMode=false;ui.tonic.value='0';ui.mix.hidden=true;parts=input;ui.song.textContent=name
 track.replaceChildren(...parts.map((k,i)=>new Option(k.name,i)))
 if(parts.length>1)track.add(new Option('合并声部','all'))
 mode.selectedIndex=/\.gp[345x]?$/i.test(name)||parts.every(k=>k.guitar)?0:1
 if(mode.selectedIndex&&parts.length===2)track.value='all'
 setup()
}
ui.demo.onclick=()=>load(midSample,'Hands.mid')
ui.guitar.onclick=()=>load(sample,'Evening.gp')
ui.solo.onchange=mode.onchange=track.onchange=()=>{try{setListening(null);ui.status.textContent='';setup()}catch(e){ui.status.textContent=e.message}}
ui.file.onchange=async()=>{
 let file=ui.file.files[0];if(!file)return
 stop();ui.busy.hidden=false;ui.status.textContent='正在读取谱面…'
 try{let bytes=new Uint8Array(await file.arrayBuffer());await new Promise(resolve=>setTimeout(resolve,50));load(bytes,file.name);ui.status.textContent=''}
 catch(e){ui.status.textContent='无法读取谱面，建议导出 MusicXML 或 MIDI。'+e.message}
 finally{ui.busy.hidden=true;ui.file.value=''}
}

function openFirst(){
 leaveCourse()
 stop();red=false;inC=analysisMode=false
 selectAudio(true,'first');keyModules=firstKeyMods()
 ui.solo.selectedIndex=0;mode.selectedIndex=1
 parts=[{notes:firstNotes,name:'双谱表'}]
 track.replaceChildren(new Option('双谱表','0'))
 ui.song.textContent='First Love · 宇多田ヒカル'
 ui.status.textContent='视频亮键转谱 · 90 BPM · F♯ → G · 原视频按音区着色，分手为练习建议 · 第 72 小节省最低重复八度'
 setup()
}
ui.firstSong.onclick=openFirst
ui.love.onclick=()=>{
 leaveCourse()
 stop();red=false;inC=analysisMode=false;selectAudio(true);ui.solo.selectedIndex=0;mode.selectedIndex=1
 parts=[{notes:small,name:'双谱表'}]
 track.replaceChildren(new Option('双谱表','0'))
 ui.song.textContent='Small Happiness · 情书'
 ui.status.textContent='视频演奏版 · 自动转谱初稿 · 小节和指法为估算 · 首调简谱 · 调性与和弦为推测'
 setup()
}
let dragBars=null,selectedBars=null,chordLoop=null
function markRange(range=selectedBars){
 const chordTxt=chordLoop&&!dragBars?' · '+chordLoop.chord+' 和弦':''
 ui.rangeText.textContent=range?(dragBars?'选择 ':'循环 ')+'第 '+range.join('–')+' 小节'+chordTxt:'拖选上方和弦条循环 · 点和弦循环该小节'
 ui.loopChord?.setAttribute('aria-pressed',String(!!chordLoop))
 for(const row of [ui.bars,chordRail.el])for(const el of row.children)
  el.classList.toggle('picked',!!range&&+el.dataset.bar>=range[0]&&+el.dataset.bar<=range.at(-1))
}
function loopChord(item){
 if(!item)return
 chordLoop={bar:item.bar,at:item.at,stop:item.stop,chord:item.chord}
 A=item.at;B=item.stop
 selectedBars=[item.bar]
 ui.barFrom.value=item.bar;ui.barTo.value=item.bar
 ui.a.textContent='A '+A.toFixed(2);ui.b.textContent='B '+B.toFixed(2)
 markRange();jump(A)
 if(!playing)play.click()
}
function loopChordBy(bar,at){
 const item=findChordSpan(bar,at)
 if(item)loopChord(item)
}
function repeatBars(x,y){
 const lo=Math.min(x,y),hi=Math.max(x,y)
 chordLoop=null
 const after=[...barMap.keys()].find(n=>n>hi)
 A=barMap.get(lo).at;B=after==null?end:barMap.get(after).at
 selectedBars=lo===hi?[lo]:[lo,hi]
 ui.barFrom.value=lo;ui.barTo.value=hi
 ui.a.textContent='A '+A.toFixed(2);ui.b.textContent='B '+B.toFixed(2)
 markRange();jump(A)
 if(!playing)play.click()
}
ui.repeatOne.onclick=()=>repeatBars(frames[index].bar,frames[index].bar)
ui.repeatRange.onclick=()=>repeatBars(+ui.barFrom.value,+ui.barTo.value)
ui.loopChord.onclick=()=>{
 const item=chordSpanAt(t)
 if(!item)return
 if(chordLoop&&Math.abs(chordLoop.at-item.at)<.0025&&Math.abs(chordLoop.stop-item.stop)<.0025){
  resetLoop()
  if(playing)update(true)
 }else loopChord(item)
}
for(const row of [ui.bars,chordRail.el]){
 row.onpointerdown=e=>{
  if(e.button!==0||!e.target.dataset.bar||dragBars)return
  const first=+e.target.dataset.bar
  const at=Number(e.target.dataset.at??barMap.get(first).at)
  dragBars={id:e.pointerId,first,last:first,at,x:e.clientX,playing}
  row.setPointerCapture(e.pointerId)
  if(playing)stop()
 }
 row.onpointermove=e=>{
  if(dragBars?.id!==e.pointerId)return
  const buttons=[...row.children].filter(el=>el.dataset.bar)
  const target=buttons.find(el=>el.getBoundingClientRect().right>e.clientX)||buttons.at(-1)
  dragBars.last=+target.dataset.bar
  markRange([dragBars.first,dragBars.last].sort((a,b)=>a-b))
 }
 row.onpointerup=e=>{
  if(dragBars?.id!==e.pointerId)return
  row.onpointermove(e)
  const d=dragBars;dragBars=null
  if(d.first!==d.last||Math.abs(e.clientX-d.x)>6)repeatBars(d.first,d.last)
  else if(row===chordRail.el)loopChordBy(d.first,d.at)
  else{jump(d.at);markRange();if(d.playing)play.click()}
 }
 row.onlostpointercapture=e=>{
  if(dragBars?.id!==e.pointerId)return
  const resume=dragBars.playing;dragBars=null;markRange()
  if(resume)play.click()
 }
}

const entrySong=new URLSearchParams(location.search).get('song')
window.__fretDynamics=()=>piano?frames.flatMap(f=>f.hit.map(n=>[n.t,n.m,n.h,n.sourceVel,n.vel,n.expression])):[]
window.__fretFirst=()=>({contacts:frames[index]?.ns.filter(n=>n.t<=t&&n.up>t).map(n=>[n.m,n.h,n.finger]),first:!!recording&&recordingSong==='first',inC,key:pcLabel(tonic()),keyText:ui.keyName.textContent,homeKey:ui.homeKey.textContent,
 notes:frames.reduce((n,f)=>n+f.hit.length,0),bars:barOrder.length,end,keys:keyModules.map(k=>k.join(':')),
 videoChords:barOrder.filter(b=>b.source==='视频和弦').length,lyricCount:firstLyrics.length,lyric:ui.lyricBar.hidden?null:ui.lyricJp.textContent+' / '+ui.lyricCn.textContent,
 firstBars:barOrder.slice(0,3).map(b=>b.name+' '+b.degree),lastBars:barOrder.slice(-2).map(b=>b.name+' '+b.degree)})
if(entrySong==='red')openRed()
else if(entrySong==='hotel'){
 const params=new URLSearchParams(location.search)
 openHotel(params.get('version')!=='studio')
 const bar=Number(params.get('bar'))
 if(Number.isInteger(bar)&&bar>=1&&bar<=hotelStarts.length)jump(hotelStarts[bar-1])
}
else if(['moonlight','chopin','bach','genshin','date','luft'].includes(entrySong)||takeById(entrySong)){
 const q=new URLSearchParams(location.search)
 const edition=q.get('edition')
 const song={luft:luftLive,date:dateLive,bach:bachLive,genshin:genshinLive,moonlight:edition==='score'?moonlight:moonLive,
  chopin:Object.hasOwn(chopinVersions,edition)?chopinVersions[edition]:chopinFull}
 openClassical(takeById(entrySong)||song[entrySong])
 const bar=barMap.get(Number(q.get('bar')))
 if(bar)jump(bar.at)
 if(entrySong==='luft'&&q.get('view')==='guitar'){
  const outside=Number(q.get('outside'))-1
  const drill=Number.isInteger(outside)&&!!luftLessons.entries[outside]
  setLuftExercise(drill?'partial':q.get('mode'),drill?'actual':q.get('strings'))
  listenLuft('guitar')
  if(drill)chooseOutside(outside)
  if(q.get('listen')==='guide'){ui.luftListen.value='guide';listenLuft()}
 }
}
else if(entrySong==='forest')ui.forestSong.click()
else if(entrySong==='first')ui.firstSong.click()
else{
 ui.love.click()
 if(entrySong==='lilac')ui.lilac.click()
}
requestAnimationFrame(tick)








