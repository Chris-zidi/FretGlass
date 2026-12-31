import zones from './piano-bank.json'
import steel from './steel-bank.json' // SONiVOX Steel-str.Gt, same license.
// SONiVOX Piano 1, extracted and repackaged from alphaTab. See SONIVOX-LICENSE.txt.
// Salamander Grand Piano (Alexander Holm, CC-BY): 每小三度一个采样，懒加载解码后优先使用。
let proZones=null
window.__pianoPro=()=>proZones&&{zones:proZones.length,decoded:proZones.filter(z=>z.buffer||z.failed).length}
fetch('piano-pro-bank.json').then(r=>r.ok?r.json():Promise.reject(r.status)).then(zs=>proZones=zs).catch(()=>{})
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
 const gain=(guitar?.19:.34)*Math.min(1.35,(n.vel??75)/68)
 const tail=guitar?.09:Math.min(.42,Math.max(.13,.22+(n.e-(n.up??n.e))*.09))
 const stopAt=until+tail
 g.gain.setValueAtTime(gain,start)
 g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain*Math.exp(-(guitar?2.3:1.15)*(until-start))),until)
 g.gain.exponentialRampToValueAtTime(.0001,stopAt)
 o.connect(g).connect(levelNode)
 o.start(start);o.stop(stopAt);voices.push(o)
 o.onended=()=>voices=voices.filter(x=>x!==o)
}
function sampledPiano(n,start,until){
 const zone=proZones&&proZones.find(z=>n.m>=z.min&&n.m<=z.max)
 if(!zone)return sampledSonivox(n,start,until)
 if(!zone.buffer){
  // 解码期间用 SONiVOX 兜底，解码完成后自动切换
  if(!zone.failed&&!zone.decoding){
   zone.decoding=true
   const bytes=Uint8Array.from(atob(zone.mp3),c=>c.charCodeAt(0))
   ctx.decodeAudioData(bytes.buffer).then(b=>{b._pro=true;zone.buffer=b}).catch(()=>{zone.failed=true;zone.decoding=false})
  }
  return sampledSonivox(n,start,until)
 }
 // Salamander 采样自带自然衰减与制音器尾音，不再叠加指数衰减；音符结束短淡出。
 const o=ctx.createBufferSource(),g=ctx.createGain()
 o.buffer=zone.buffer
 o.playbackRate.value=2**((n.m-zone.root)/12)
 const gain=.42*Math.min(1.35,(n.vel??75)/68)
 const tail=.18
 const stopAt=Math.min(until+tail,start+zone.buffer.duration/o.playbackRate.value)
 g.gain.setValueAtTime(gain,start)
 g.gain.setValueAtTime(gain,Math.max(start,stopAt-.12))
 g.gain.linearRampToValueAtTime(.0001,stopAt)
 o.connect(g).connect(levelNode)
 o.start(start);o.stop(stopAt);voices.push(o)
 o.onended=()=>voices=voices.filter(x=>x!==o)
}
