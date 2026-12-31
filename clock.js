// Schedule synthesis in audio time. The draw loop follows the output device clock.
let origin=0,offset=0,queue=0,rate=1
function arm(at){
 offset=at;rate=+ui.speed.value;origin=ctx.currentTime+.075
 if(luftDemo()){
  queue=0
  while(queue<luftAttacks().length&&luftAttacks()[queue].e<=at)queue++
  schedule();return
 }
 const ns=strOpen?strNotes():null
 if(ns&&ns.length){
  queue=0
  while(queue<ns.length&&ns[queue].t<at){
   const n=ns[queue++]
   if(n.e>at)sound([n],at)
  }
  schedule()
  return
 }
 queue=frames.findIndex(f=>f.at>=at)
 if(queue<0)queue=frames.length
 const prev=frames[queue-1]
 if(prev)sound(prev.ns.filter(n=>(n.up??n.e)>at),at)
 schedule()
}
function schedule(){
 const horizon=offset+(ctx.currentTime-origin+.45)*rate
 if(luftDemo()){
  const groups=luftAttacks()
  while(queue<groups.length&&groups[queue].t<horizon){
   const g=groups[queue++]
   if(!B||g.t<B)playLuftStroke(g)
  }
  return
 }
 const ns=strOpen?strNotes():null
 if(ns&&ns.length){
  while(queue<ns.length&&ns[queue].t<horizon){
   const n=ns[queue++]
   if(!B||n.t<B)sound([n],n.t)
  }
  return
 }
 while(queue<frames.length&&frames[queue].at<horizon){
  let f=frames[queue++]
  if(!B||f.at<B)sound(f.hit,f.at)
 }
}
function audible(){
 schedule()
 const stamp=ctx.getOutputTimestamp?.()
 const clock=stamp?.performanceTime?stamp.contextTime+(performance.now()-stamp.performanceTime)/1000:ctx.currentTime-(ctx.outputLatency||0)
 return Math.max(offset,offset+(clock-origin)*rate)
}
// A muted rake is a short, unpitched attack, even at practice speed.
let rakeNoise
function soundMute(start,until){
 if(!rakeNoise||rakeNoise.sampleRate!==ctx.sampleRate){
  rakeNoise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.04),ctx.sampleRate)
  const samples=rakeNoise.getChannelData(0)
  let seed=37,low=0
  for(let i=0;i<samples.length;i++){
   seed=(seed*16807)%2147483647
   low+=.35*(seed/1073741824-1-low)
   samples[i]=low*Math.exp(-6*i/samples.length)
  }
 }
 const o=ctx.createBufferSource(),g=ctx.createGain()
 o.buffer=rakeNoise;g.gain.value=.13
 o.connect(g).connect(levelNode)
 o.start(start);o.stop(Math.min(until,start+rakeNoise.duration));voices.push(o)
 o.onended=()=>voices=voices.filter(x=>x!==o)
}
function sound(ns,at){
 const start=origin+(at-offset)/rate
 for(const n of ns){
  if(!hotelAudible(n)||piano&&heardHand!==null&&n.h!==heardHand)continue
  const until=origin+(Math.min(n.soundEnd??n.up??n.e,B||end)-offset)/rate
  if(until<=start||until<=ctx.currentTime)continue
  if(n.dead){
   if(at===n.t)soundMute(start,until)
   continue
  }
  if(midiActive())midiNote(n,start,until,at) // mini键盘：叠加发到键盘，电脑音源照常
  // 钢琴类合成音统一走采样钢琴（SONiVOX Piano 1）：谱音对照/数字音/声部示范不再用正弦电声。
  if(piano&&zones.some(z=>n.m>=z.min&&n.m<=z.max)){
   sampledPiano(n,start,until);continue
  }
  let o=ctx.createOscillator(),g=ctx.createGain()
  o.type=piano?'sine':'triangle';o.frequency.value=440*2**((n.m-69)/12)
  if(n.bend?.length||n.slide?.length){
   o.detune.setValueAtTime(100*pitchAt(n,at),start)
   for(const u of motionKnots(n)){
    const when=origin+(n.t+(n.e-n.t)*u-offset)/rate
    const d=curveValue(n.bend,u)+curveValue(n.slide,u)
    if(when>start)o.detune.linearRampToValueAtTime(d*100,when)}
  }
  g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(.075*(n.vel??80)/80,start+.002)
  // A quick decay used to hide the end of a bend or a long slide.
  if(red&&n.harmonic){
   // Let the high overtone ring through the entry of the next chord, then fade.
   g.gain.exponentialRampToValueAtTime(.028,start+(until-start)*.62)
   g.gain.exponentialRampToValueAtTime(.0001,until)
  }else if((red||hotel)&&!piano&&until-start>.018){
   g.gain.exponentialRampToValueAtTime(hotel ? .042*(n.vel??80)/80 : .042,until-.015)
   g.gain.exponentialRampToValueAtTime(.0001,until)
  }else{
   // Number tones sustain for their written length, then release quickly — no mid-note die-out.
   const vol=.075*(n.vel??80)/80
   g.gain.setValueAtTime(vol,Math.max(start+.003,until-Math.min(.09,(until-start)*.3)))
   g.gain.linearRampToValueAtTime(.0001,until)
  }
  if(n.gainCurve){
   // A held string can recede under a newly picked string and reappear
   // without a second pick. Resuming mid-gesture preserves that balance.
   const level=ctx.createGain()
   level.gain.setValueAtTime(motionAt(n,n.gainCurve,at),start)
   for(const [u,value] of n.gainCurve){
    const when=origin+(n.t+(n.e-n.t)*u-offset)/rate
    if(when>start)level.gain.linearRampToValueAtTime(value,when)
   }
   o.connect(level).connect(g)
  }else o.connect(g)
  if(hotel&&hotelVoice<0&&n.voice!=null&&ctx.createStereoPanner){
   const pan=ctx.createStereoPanner();pan.pan.value=n.voice ? .45 : -.45
   g.connect(pan).connect(levelNode)
  }else g.connect(levelNode)
  o.start(start);o.stop(until);voices.push(o)
  o.onended=()=>voices=voices.filter(x=>x!==o)
 }
}

let levelNode
const samples=new Float32Array(1024)
function readLevel(){
 if(!playing||!levelNode){if(ui.level.value)ui.level.value=0;return}
 let peak=0
 if(original()&&!backing.bus){
  // iOS keeps the element out of the WebAudio graph, so estimate the meter from the notes being held.
  const f=frames[index]
  if(f)for(const n of f.ns)if((n.up??n.e)>t&&n.t<=t)peak=Math.min(1,peak+.16*(n.vel??80)/80)
  peak*=.55
 }else{
  levelNode.getFloatTimeDomainData(samples)
  for(const x of samples)peak=Math.max(peak,Math.abs(x))
 }
 ui.level.value=Math.max(ui.level.value*.85,Math.sqrt(peak))
}
