// mini键盘：独立的 MIDI 输出开关。打开后合成谱音在电脑采样照常播放的同时，叠加发一份到
// 外接键盘/音源（用键盘自己的音色），谱音对照本身始终留在电脑。借鉴和弦练习器的 Web MIDI 引擎：
// note-on [0x90|ch,n,vel]、note-off [0x80|ch,n,0]，send() 第二参数为 performance 时间戳，
// 弯音/滑弦用 pitch bend 14 位近似（假定键盘弯音范围 ±2 半音，GM 默认）。
let midiOutAccess=null,midiOutPort=null,midiOutOn=false
const midiChannels=new Set()
const KB_RE=/digital ?keyboard|yamaha|psr|casio|roland|clavinova|korg|mpk|midi ?keyboard|keyboards?/i
const AVOID_RE=/steinberg|ur-?\d|focusrite|scarlett|usb ?audio|loopmidi|through/i
function midiSupported(){return typeof navigator!=='undefined'&&!!navigator.requestMIDIAccess}
function midiOutputs(){return midiOutAccess?[...midiOutAccess.outputs.values()]:[]}
function midiActive(){return midiOutOn&&midiOutPort&&midiOutPort.state!=='disconnected'}
function midiOutPaint(){
 ui.midiOut.setAttribute('aria-pressed',String(midiOutOn))
 ui.midiOut.title=midiOutOn?'谱音经「'+midiOutPort.name+'」的键盘音色播放（点击切回内置音源）':'用 MIDI 键盘的音色播放谱音（点击连接）'
}
async function midiToggle(){
 if(midiOutOn){midiAllOff();midiOutOn=false;midiOutPaint();ui.status.textContent='mini键盘已断开，只播电脑采样';return}
 if(!midiSupported()){ui.status.textContent='此浏览器不支持 Web MIDI，请用 Chrome/Edge';return}
 try{midiOutAccess=await navigator.requestMIDIAccess({sysex:false})}
 catch(e){ui.status.textContent='MIDI 访问被拒绝：'+e.message;return}
 const outs=midiOutputs()
 if(!outs.length){ui.status.textContent='未检测到 MIDI 输出设备，请确认键盘已开机并连接';return}
 const pick=outs.find(p=>KB_RE.test(p.name)&&!AVOID_RE.test(p.name))||outs.find(p=>!AVOID_RE.test(p.name))||outs[0]
 try{if(pick.connection!=='open')pick.open()}catch(e){}
 midiOutPort=pick;midiOutOn=true;midiOutPaint()
 ui.status.textContent='mini键盘已连接「'+pick.name+'」：谱音在电脑采样照常播放，并叠加发到键盘（弯音 ±2 半音近似）'
 midiOutAccess.onstatechange=()=>{
  if(midiOutOn&&midiOutPort.state==='disconnected'){midiChannels.clear();midiOutOn=false;midiOutPaint();ui.status.textContent='MIDI 键盘已断开，切回内置音源'}
 }
}
function midiBend14(d){
 const v=Math.max(0,Math.min(16383,Math.round(8192+8192*Math.max(-2,Math.min(2,d))/2)))
 return [v&127,v>>7]
}
let midiOutSent=0
function midiNote(n,start,until,at=n.t){
 if(n.dead||!midiActive())return
 const m=Math.round(n.m)
 if(!Number.isFinite(m)||m<0||m>127)return
 const ch=hotel?(n.midiChannel??n.voice??0):0 // 弯音作用于整条通道，主奏与和声必须分开。
 const clock=ctx.currentTime,now=performance.now()
 const first=Math.max(start,clock)
 if(until<=first)return
 const stamp=t=>now+(t-clock)*1000
 const vel=piano?Math.max(1,Math.min(127,Math.round(n.vel??75))):Math.max(30,Math.min(120,Math.round((n.vel??80)*1.1)))
 const knots=motionKnots(n),moving=knots.length>0
 // Fit the complete gesture into the wheel's ±2 range when possible.
 // A 3-semitone bend uses key m+1 and bends from −1 to +2 without re-picking.
 const shifts=knots.map(u=>curveValue(n.bend,u)+curveValue(n.slide,u))
 const lo=Math.ceil(Math.max(0,...shifts)-2),hi=Math.floor(Math.min(0,...shifts)+2)
 const anchor=lo<=hi?Math.max(lo,Math.min(hi,0)):null
 let key=null
 function point(time,sec){
  const d=pitchAt(n,sec)
  // Wider glides need a new base key. Keep it until the wheel runs out of travel.
  const shift=anchor??(key!==null&&Math.abs(m+d-key)<=2?key-m:3*Math.round(d/3))
  const next=Math.max(0,Math.min(127,m+shift))
  const ts=stamp(time)
  if(key!==null&&key!==next)midiOutPort.send([0x80|ch,key,0],ts)
  if(moving)midiOutPort.send([0xe0|ch,...midiBend14(d+m-next)],ts)
  if(key!==next)midiOutPort.send([0x90|ch,next,vel],ts)
  key=next
 }
 try{
  midiChannels.add(ch)
  // 从当前谱面位置续播，保留原曲线时间。循环截断时不把后半段压到结束点。
  let from=at+(first-start)*rate
  point(first,from)
  midiOutSent++
  if(moving)for(const u of knots){
   const to=Math.min(n.t+(n.e-n.t)*u,at+(until-start)*rate)
   if(to<=from)continue
   // MIDI 不会自动做线性过渡。按四分之一半音插值，约每 10 ms 最多发一次。
   const stepsByTime=Math.ceil((to-from)/rate/.01)
   const stepsByPitch=Math.ceil(Math.abs(pitchAt(n,to)-pitchAt(n,from))/.25)
   const steps=Math.max(1,Math.min(stepsByTime,stepsByPitch))
   for(let i=1;i<=steps;i++){
    const sec=from+(to-from)*i/steps
    const time=start+(sec-at)/rate
    if(time<until-1e-6)point(time,sec)
   }
   from=to
  }
  midiOutPort.send([0x80|ch,key,0],stamp(until))
  if(moving)midiOutPort.send([0xe0|ch,0,64],stamp(until))
 }catch(e){}
}
function midiAllOff(){
 if(!midiActive()||!midiChannels.size)return
 // 先撤销预排事件，再立即停音并复位。只处理本轮实际使用的通道。
 try{midiOutPort.clear?.()}catch(e){}
 for(const ch of midiChannels){
  try{
   midiOutPort.send([0xb0|ch,120,0])
   midiOutPort.send([0xb0|ch,123,0])
   midiOutPort.send([0xe0|ch,0,64])
  }catch(e){}
 }
 midiChannels.clear()
}
ui.midiOut.onclick=()=>{midiToggle()}
window.__fretMidi=()=>({on:midiOutOn,port:midiOutPort&&midiOutPort.name,sent:midiOutSent})
