import zones from './piano-bank.json'
import steel from './steel-bank.json' // SONiVOX Steel-str.Gt, same license.
// SONiVOX Piano 1, extracted and repackaged from alphaTab. See SONIVOX-LICENSE.txt.
// Salamander Grand Piano (Alexander Holm, CC-BY). Keep one timbre throughout a take,
// including the first attack, the first visit to a new register and loop restarts.
let proZones=null,proActive=false,pianoPending=null
const proBank=fetch('piano-pro-bank.json').then(r=>r.ok?r.json():Promise.reject(r.status))
 .then(zs=>{if(Array.isArray(zs)&&zs.length)proZones=zs}).catch(()=>{})
window.__pianoPro=()=>proZones&&{zones:proZones.length,decoded:proZones.filter(z=>z.buffer).length,
 failed:proZones.filter(z=>z.failed).length,pending:!!pianoPending,active:proActive}
const zoneFor=m=>proZones?.find(z=>m>=z.min&&m<=z.max)
function decodePiano(z){
 if(!z.decoding)z.decoding=Promise.resolve().then(()=>{
  const bytes=Uint8Array.from(atob(z.mp3),c=>c.charCodeAt(0))
  return ctx.decodeAudioData(bytes.buffer)
 }).then(b=>{b._pro=true;z.buffer=b}).catch(()=>{z.failed=true})
 return z.decoding
}
function startScore(at){
 if(!piano||luftDemo()){arm(at);return}
 const source=strOpen&&strNotes().length?strNotes():null
 const needed=new Set()
 function add(n){if(n.m>=21&&n.m<=108)needed.add(n.m)}
 if(source)source.forEach(add)
 else for(const frame of frames)frame.hit.forEach(add)
 const required=()=>[...new Set([...needed].map(zoneFor))]
 if(proZones&&required().every(z=>z?.buffer)){
  proActive=true;ui.mix.options[1].text='谱音对照';arm(at);return
 }
 // Freeze the playhead during the initial decode. A later pause, seek or song
 // change invalidates this exact request, so it can never restart stale audio.
 const request=pianoPending={}
 const ready=proBank.then(async()=>{
  if(!proZones||pianoPending!==request)return false
  const list=required()
  await Promise.all(list.filter(Boolean).map(decodePiano))
  return list.every(z=>z?.buffer)
 })
 const timeout=new Promise(resolve=>{request.timer=setTimeout(()=>resolve(false),2500)})
 play.textContent='Ⅱ 备音'
 Promise.race([ready,timeout]).then(ok=>{
  clearTimeout(request.timer)
  if(pianoPending!==request)return
  pianoPending=null
  proActive=ok
  play.textContent='Ⅱ 暂停'
  ui.mix.options[1].text=ok?'谱音对照':'谱音对照 · 备用琴'
  arm(at)
 })
}
function cancelScoreStart(){
 if(!pianoPending)return
 clearTimeout(pianoPending.timer)
 pianoPending=null
 if(playing)play.textContent='Ⅱ 暂停'
}
function startSample(o,g,start,stopAt,elapsed=0,velocity=null){
 // A soft hammer has a duller attack. Keep the same sampled piano and
 // never colour a recorded track, backing stem, or guitar voice.
 if(velocity!=null){
  const hammer=ctx.createBiquadFilter()
  hammer.type='highshelf'
  hammer.frequency.value=2450
  hammer.gain.value=Math.max(-4.5,Math.min(1,(velocity-70)*.09))
  o.connect(hammer).connect(g)
 }else o.connect(g)
 g.connect(levelNode)
 o.start(start,elapsed);o.stop(stopAt);voices.push(o)
 o.onended=()=>voices=voices.filter(x=>x!==o)
 o.release=()=>{
  const now=ctx.currentTime
  if(now<=start){o.stop();return}
  const gain=g.gain
  if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now)
  else{const value=gain.value;gain.cancelScheduledValues(now);gain.setValueAtTime(value,now)}
  gain.linearRampToValueAtTime(0,now+.014)
  o.stop(Math.min(stopAt,now+.015))
 }
}
function sampledSonivox(n,start,until,guitar=false){
 const zone=(guitar?steel:zones).find(z=>n.m>=z.min&&n.m<=z.max)
 if(!zone)return
 if(!zone.buffer){
  const bytes=Uint8Array.from(atob(zone.pcm),c=>c.charCodeAt(0))
  const pcm=new Int16Array(bytes.buffer)
  zone.buffer=ctx.createBuffer(1,pcm.length,zone.rate)
  zone.buffer.copyToChannel(Float32Array.from(pcm,x=>x/32768),0)
 }
 const o=ctx.createBufferSource(),g=ctx.createGain()
 o.buffer=zone.buffer
 o.loop=true;o.loopStart=zone.start/zone.rate;o.loopEnd=zone.end/zone.rate
 o.playbackRate.value=2**((n.m-zone.root+zone.cents/100)/12)
 const gain=.19*(guitar?Math.min(1.35,(n.vel??75)/68):gainOf(n.vel))
 const tail=guitar?.09:Math.min(.42,Math.max(.13,.22+(n.e-(n.up??n.e))*.09))
 const stopAt=until+tail
 // The backup piano has a short attack followed by a looping sustain.
 // Resume at the right loop phase and volume, even after a speed change.
 const age=guitar?0:Math.max(0,(offset-n.t)/rate)
 let elapsed=age*o.playbackRate.value
 if(elapsed>=o.loopEnd)elapsed=o.loopStart+(elapsed-o.loopStart)%(o.loopEnd-o.loopStart)
 const levelAt=seconds=>Math.max(.0002,gain*Math.exp(-(guitar?2.3:1.15)*seconds))
 if(age){
  const fade=Math.min(.012,until-start)
  g.gain.setValueAtTime(0,start)
  g.gain.linearRampToValueAtTime(levelAt(age+fade),start+fade)
 }else g.gain.setValueAtTime(gain,start)
 g.gain.exponentialRampToValueAtTime(levelAt(age+until-start),until)
 g.gain.exponentialRampToValueAtTime(.0001,stopAt)
 startSample(o,g,start,stopAt,elapsed,guitar?null:n.vel)
}
function sampledPiano(n,start,until){
 const zone=proActive&&zoneFor(n.m)
 if(!zone?.buffer)return sampledSonivox(n,start,until)
 // Salamander 采样自带自然衰减与制音器尾音，不再叠加指数衰减；音符结束短淡出。
 const o=ctx.createBufferSource(),g=ctx.createGain()
 o.buffer=zone.buffer
 o.playbackRate.value=2**((n.m-zone.root)/12)
 const gain=.42*gainOf(n.vel)
 const tail=.18
 // A resume within a held note must not fire the hammer all over again.
 const elapsed=Math.max(0,(offset-n.t)/rate)*o.playbackRate.value
 const stopAt=Math.min(until+tail,start+(zone.buffer.duration-elapsed)/o.playbackRate.value)
 if(stopAt<=start)return
 // Fade into the sustain when resuming. A fresh note keeps its natural attack.
 g.gain.setValueAtTime(elapsed?0:gain,start)
 if(elapsed)g.gain.linearRampToValueAtTime(gain,Math.min(start+.012,stopAt))
 g.gain.setValueAtTime(gain,Math.max(start,stopAt-.12))
 g.gain.linearRampToValueAtTime(.0001,stopAt)
 startSample(o,g,start,stopAt,elapsed,n.vel)
}
