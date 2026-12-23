import zones from './piano-bank.json'
// SONiVOX Piano 1, extracted and repackaged from alphaTab. See SONIVOX-LICENSE.txt.
function sampledPiano(n,start,until){
 const zone=zones.find(z=>n.m>=z.min&&n.m<=z.max)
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
 const gain=.34*Math.min(1.35,(n.vel??75)/68)
 const tail=Math.min(.42,Math.max(.13,.22+(n.e-(n.up??n.e))*.09))
 const stopAt=until+tail
 g.gain.setValueAtTime(gain,start)
 g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain*Math.exp(-1.15*(until-start))),until)
 g.gain.exponentialRampToValueAtTime(.0001,stopAt)
 o.connect(g).connect(levelNode)
 o.start(start);o.stop(stopAt);voices.push(o)
 o.onended=()=>voices=voices.filter(x=>x!==o)
}
