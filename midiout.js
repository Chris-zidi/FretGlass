// mini键盘：独立的 MIDI 输出开关。打开后合成谱音在电脑采样照常播放的同时，叠加发一份到
// 外接键盘/音源（用键盘自己的音色），谱音对照本身始终留在电脑。借鉴和弦练习器的 Web MIDI 引擎：
// note-on [0x90,ch,n,vel]、note-off [0x80,ch,n,0]，send() 第二参数为 performance 时间戳，
// 弯音/滑弦用 pitch bend 14 位近似（假定键盘弯音范围 ±2 半音，GM 默认）。
let midiOutAccess=null,midiOutPort=null,midiOutOn=false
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
 if(midiOutOn){midiOutOn=false;midiAllOff();midiOutPaint();ui.status.textContent='mini键盘已断开，只播电脑采样';return}
 if(!midiSupported()){ui.status.textContent='此浏览器不支持 Web MIDI，请用 Chrome/Edge';return}
 try{midiOutAccess=await navigator.requestMIDIAccess({sysex:false})}
 catch(e){ui.status.textContent='MIDI 访问被拒绝：'+e.message;return}
 const outs=midiOutputs()
 if(!outs.length){ui.status.textContent='未检测到 MIDI 输出设备，请确认键盘已开机并连接';return}
 const pick=outs.find(p=>KB_RE.test(p.name)&&!AVOID_RE.test(p.name))||outs.find(p=>!AVOID_RE.test(p.name))||outs[0]
 try{if(pick.connection!=='open')pick.open()}catch(e){}
 midiOutPort=pick;midiOutOn=true;midiAllOff();midiOutPaint()
 ui.status.textContent='mini键盘已连接「'+pick.name+'」：谱音在电脑采样照常播放，并叠加发到键盘（弯音 ±2 半音近似）'
 midiOutAccess.onstatechange=()=>{
  if(midiOutPort&&midiOutPort.state==='disconnected'){midiOutOn=false;midiOutPaint();ui.status.textContent='MIDI 键盘已断开，切回内置音源'}
 }
}
function midiBend14(d){
 const v=Math.max(0,Math.min(16383,Math.round(8192+8192*Math.max(-2,Math.min(2,d))/2)))
 return [v&127,v>>7]
}
let midiOutSent=0
function midiNote(n,start,until){
 if(!midiActive())return
 midiOutSent++
 const m=Math.round(n.m)
 if(m<0||m>127)return
 const now=performance.now()
 const at=now+Math.max(0,(start-ctx.currentTime)*1000)
 const off=now+Math.max(0,(until-ctx.currentTime)*1000)
 const vel=Math.max(30,Math.min(120,Math.round((n.vel??80)*1.1)))
 try{
  midiOutPort.send([0x90,m,vel],at)
  midiOutPort.send([0x80,m,0],off)
  if(n.bend?.length||n.slide?.length){
   midiOutPort.send([0xE0,...midiBend14(pitchAt(n,n.t))],at)
   for(const u of motionKnots(n)){
    const when=now+Math.max(0,(start+(until-start)*u-ctx.currentTime)*1000)
    midiOutPort.send([0xE0,...midiBend14(curveValue(n.bend,u)+curveValue(n.slide,u))],when)
   }
   midiOutPort.send([0xE0,0,64],off)
  }
 }catch(e){}
}
function midiAllOff(){
 if(!midiOutPort)return
 try{midiOutPort.send([0xB0,120,0]);midiOutPort.send([0xB0,123,0])}catch(e){}
}
ui.midiOut.onclick=()=>{midiToggle()}
window.__fretMidi=()=>({on:midiOutOn,port:midiOutPort&&midiOutPort.name,sent:midiOutSent})
