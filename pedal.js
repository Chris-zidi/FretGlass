import pedalData from './pedals.json'
const pedalPanel=document.getElementById('pedalPanel'),pedalLane=document.getElementById('pedalLane')
const pedalVoice=document.getElementById('pedalVoice')
const pedalArt=document.getElementById('pedalArt'),pedalTimer=document.getElementById('pedalTimer'),pedalArc=document.getElementById('pedalArc')
const pedalLever=document.getElementById('pedalLever'),pedalFoot=document.getElementById('pedalFoot')
let pedalLabel='松开'
let spans=[],cues=[],speechOn=false,lastCue=-1,utterance=null
function midiPedals(track){
 const out=[]
 let start=null
 for(const ev of track.controlChanges[64]||[]){
  if(ev.value>=.5){start??=ev.time}
  else if(start!==null){out.push([start,ev.time]);start=null}
 }
 if(start!==null)out.push([start,track.duration])
 return out
}
function configurePedals(selected){
 const inferred=recording||ensemble
 const raw=classic()?classic().pedals:recording?(pedalData[recordingSong]||[]):ensemble?pedalData.lilac:selected.flatMap(k=>k?.pedals||[])
 spans=[]
 for(const [a,stop] of [...raw].sort((x,y)=>x[0]-y[0])){
  const b=Math.min(stop,end)
  if(b<=a||(inferred&&b-a<.1))continue
  const prev=spans.at(-1)
  if(prev&&prev[1]>a)prev[1]=Math.max(prev[1],b)
  else spans.push([a,b])
 }
 pedalPanel.hidden=pedalLane.hidden=!piano||!spans.length
 const source=document.getElementById('pedalSource')
 source.title=classic()?.camera?'原片未拍到脚。根据录音估算，不能确认实际踩放。':''
 source.textContent=classic()?.camera?'录音推测':inferred?'踏板推测':classic()?'谱面踏板':'MIDI 踏板'
 cues=[]
 spans.forEach(([a,b],i)=>{
  if(i&&a-spans[i-1][1]<.23){cues.pop();cues.push([spans[i-1][1],'换踏板'])}
  else cues.push([a,'踩下'])
  if(b<end||!classic()?.camera)cues.push([b,'松开'])
 })
}
function resetPedalVoice(){
 if(utterance)window.speechSynthesis?.cancel()
 utterance=null;lastCue=-1
}
function speakPedal(word){
 if(!speechOn||!word)return
 if(utterance)speechSynthesis.cancel()
 const u=new SpeechSynthesisUtterance(word)
 utterance=u;u.lang='zh-CN';u.rate=1.25;u.volume=.75
 u.onend=()=>{if(utterance===u)utterance=null}
 u.onerror=e=>{
  if(utterance!==u||['canceled','interrupted'].includes(e.error))return
  utterance=null;speechOn=false;pedalVoice.textContent='语音不可用';pedalVoice.setAttribute('aria-pressed','false')
 }
 speechSynthesis.speak(u)
}
pedalVoice.disabled=!window.speechSynthesis
pedalVoice.onclick=()=>{
 speechOn=!speechOn
 pedalVoice.textContent=speechOn?'语音开':'语音关'
 pedalVoice.setAttribute('aria-pressed',String(speechOn))
 resetPedalVoice()
 if(speechOn){lastCue=cues.findLastIndex(c=>c[0]<=t);speakPedal(pedalLabel)}
}
function syncPedal(){
 if(pedalPanel.hidden)return
 const i=cues.findLastIndex(c=>c[0]<=t)
 const current=cues[i]
 const j=spans.findLastIndex(([a])=>a<=t)
 const prev=spans[j],next=spans[j+1],down=!!prev&&t<prev[1]
 const label=current?.[1]==='换踏板'&&t-current[0]<.32?'换踏板':down?'踩住':'松开'
 pedalLabel=label
 const until=down?prev[1]:next?.[0],from=down?prev[0]:(prev?.[1]??0)
 const seconds=until==null?0:Math.max(0,until-t)
 const ratio=Math.min(1,seconds/Math.max(.001,until-from))
 const ramp=Math.min(1,Math.max(0,(t-from)/Math.min(.09,Math.max(.001,(until??from+1)-from)*.6)))
 const ease=ramp*ramp*(3-2*ramp)
 const depth=down?ease:prev?1-ease:0
 pedalFoot.setAttribute('transform','rotate('+(depth*10)+' 19 60)')
 pedalLever.setAttribute('transform','rotate('+(-depth*14)+' 145 55)')
 pedalPanel.classList.toggle('pressed',down)
 pedalArc.setAttribute('stroke-dasharray',100*ratio+' 100')
 const cut=classic()?.camera&&down&&until>=end
 const value=cut?'片尾':until==null?'—':seconds.toFixed(1)+'s'
 if(pedalTimer.textContent!==value)pedalTimer.textContent=value
 pedalArt.setAttribute('aria-label',cut?'估算延续到片尾，释放时间不明':until==null?label:label+' · '+value+(down?' 后松开':' 后踩下'))
 if(playing&&speechOn){
  if(lastCue!==i&&current)speakPedal(t-current[0]<.25?current[1]:label)
  lastCue=i
 }
}
function drawPedals(page,W,width){
 if(pedalLane.hidden)return
 let svg='<svg width="100%" height="23" viewBox="0 0 '+W+' 23" preserveAspectRatio="none"><text x="12" y="16" fill="#86e9da" font-size="13">Ped.</text>'
 page.forEach((bar,i)=>{
  const l=85+i*width,r=l+width,a=bar.at,b=bar.until??barOrder[bar.order+1]?.at??end
  const pos=s=>{
   if(classic())return staffTimeX(scorePage[i],s,width)
   if(s<=a)return l
   if(s>=b)return r
   if(ensemble)return l+22+(width-44)*(s-a)/Math.max(.001,(lilacGrid[bar.bar]??108.19)-a)
   const j=bar.frames.findLastIndex(f=>f.at<=s)
   const x=locations[bar.first-firstFrame+j],next=bar.frames[j+1]
   return x+((next?locations[bar.first-firstFrame+j+1]:r)-x)*(s-bar.frames[j].at)/Math.max(.001,(next?.at??b)-bar.frames[j].at)
  }
  svg+='<path stroke="#354153" d="M'+l+' 0v23"/>'
  for(const [start,stop] of spans){
   if(stop<=a||start>=b)continue
   const x=pos(start),y=pos(stop)
   svg+='<path fill="none" stroke="#70dfcd" stroke-width="1.5" d="M'+x+' '+(start<a?16:5)+'V16H'+y+'V'+(stop>b?16:5)+'"/>'
  }
 })
 pedalLane.innerHTML=svg+'</svg>'
}
