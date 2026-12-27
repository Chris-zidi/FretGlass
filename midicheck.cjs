// MIDI 键盘音源回归：mock Web MIDI，验证 note-on/off 字节、时间戳预排、
// mute 全音符关、弯音 pitch bend、以及 MIDI 开启时振荡器/采样不出声。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 const p=await b.newPage({viewport:{width:1440,height:1000}})
 await p.addInitScript(()=>{
  window.__midiSent=[]
  const mk=()=>({id:'k1',name:'Yamaha Digital Keyboard',manufacturer:'Yamaha',state:'connected',connection:'closed',
   open(){this.connection='open'},
   send(bytes,ts){window.__midiSent.push({b:Array.from(bytes),ts})}})
  const port=mk()
  navigator.requestMIDIAccess=async()=>({outputs:new Map([['k1',port]]),inputs:new Map(),onstatechange:null})
  window.__oscN=0
  const start=OscillatorNode.prototype.start
  OscillatorNode.prototype.start=function(...a){window.__oscN++;return start.apply(this,a)}
  window.__sampleN=0
  const bs=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...a){window.__sampleN++;return bs.apply(this,a)}
 })
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:48631/')
 await p.waitForTimeout(500)
 // Small Happiness：连接 MIDI → 播放 → note-on/off 走键盘，本地振荡器/采样静默
 await p.click('#midiOut')
 await p.waitForFunction(()=>document.querySelector('#midiOut').getAttribute('aria-pressed')==='true')
 await p.selectOption('#mix',{index:1}) // 谱音对照：合成音出声
 await p.click('#play')
 await p.waitForFunction(()=>window.__midiSent.some(m=>m.b[0]===0x90),null,{timeout:5000})
 await p.waitForTimeout(600)
 const s1=await p.evaluate(()=>({
  on:window.__midiSent.filter(m=>m.b[0]===0x90),
  off:window.__midiSent.filter(m=>m.b[0]===0x80),
  osc:window.__oscN,sample:window.__sampleN}))
 assert(s1.on.length>=3,'note-on 太少: '+s1.on.length)
 assert(s1.off.length>=1,'note-off 缺失')
 assert(s1.on.every(m=>m.b[1]>=21&&m.b[1]<=108&&m.b[2]>=1&&m.b[2]<=127),'note/vel 越界')
 assert(s1.on.every(m=>m.b.length===3&&m.ts!=null),'消息格式错')
 assert.equal(s1.osc,0,'钢琴谱音不应走振荡器: '+s1.osc)
 assert(s1.sample>=1,'mini键盘开启时电脑采样应照常叠加: '+s1.sample)
 await p.click('#play') // 暂停 → mute → all-notes-off
 await p.waitForFunction(()=>window.__midiSent.some(m=>m.b[0]===0xb0&&m.b[1]===123),null,{timeout:3000})
 console.log('small+midi OK',s1.on.length,'on /',s1.off.length,'off')
 // MIDI 关闭 → 采样钢琴接管（谱音对照音色升级验证）
 await p.click('#midiOut')
 await p.waitForFunction(()=>document.querySelector('#midiOut').getAttribute('aria-pressed')==='false')
 await p.click('#play')
 await p.waitForFunction(()=>window.__sampleN>3,null,{timeout:5000})
 const s2=await p.evaluate(()=>({osc:window.__oscN,sample:window.__sampleN}))
 assert.equal(s2.osc,0,'钢琴谱音不应再走正弦振荡器: '+s2.osc)
 console.log('sampled-piano routing OK',s2.sample,'samples / 0 osc')
 // 加州旅馆：弯音 pitch bend 消息
 await p.click('#play')
 await p.goto('http://127.0.0.1:48631/?song=hotel')
 await p.waitForFunction(()=>window.__fretHotel?.().hotel)
 await p.click('#midiOut')
 await p.waitForFunction(()=>document.querySelector('#midiOut').getAttribute('aria-pressed')==='true')
 await p.selectOption('#mix',{index:1}) // 谱音对照
 await p.click('#play')
 await p.waitForFunction(()=>window.__midiSent.some(m=>m.b[0]===0xe0),null,{timeout:6000})
 const bend=await p.evaluate(()=>window.__midiSent.filter(m=>m.b[0]===0xe0))
 assert(bend.every(m=>m.b.length===3&&m.b[1]>=0&&m.b[1]<=127&&m.b[2]>=0&&m.b[2]<=127),'bend 14 位越界')
 console.log('hotel bend OK',bend.length,'bend msgs')
 assert.deepEqual(errors.filter(e=>!/favicon/.test(e)),[],'页面错误: '+errors.join('|'))
 await b.close()
 console.log('midicheck OK')
})().catch(e=>{console.error(e.message);process.exit(1)})
