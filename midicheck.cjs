// MIDI 键盘音源回归：mock Web MIDI，验证 note-on/off 字节、时间戳预排、
// 清空预排与复位、双声部滑音，以及开启 MIDI 时电脑采样仍照常播放。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const {duet}=require('./hotel-review.json')
function checkReset(events,channels){
 assert(events[0]?.clear,'应先撤销预排消息')
 const immediate=events.slice(1).filter(e=>e.ts==null).map(e=>e.b)
 for(const ch of channels)for(const expected of [[0xb0|ch,120,0],[0xb0|ch,123,0],[0xe0|ch,0,64]]){
  assert(immediate.some(b=>b.length===3&&b.every((v,i)=>v===expected[i])),'缺少立即停音或回中 '+expected)
 }
 assert.equal(immediate.length,channels.length*3,'只复位使用过的通道')
}
function checkSlide(events,n,resumed){
 const ch=n.voice
 const notes=events.filter(e=>e.b[0]===(0x90|ch))
 assert(notes.length,'缺少声部 '+ch)
 if(!resumed)assert.equal(notes[0].b[1],n.m,'滑音起点')
 const last=notes.at(-1)
 const bends=events.filter(e=>e.b[0]===(0xe0|ch)&&e.ts>=last.ts)
 assert.equal(bends[0]?.ts,last.ts,'基音切换时必须同步发送弯音')
 const target=n.m+n.slide.at(-1)[1]
 const pitches=bends.map(({b})=>last.b[1]+(b[1]+128*b[2]-8192)/4096)
 assert((resumed?pitches.slice(0,1):pitches).some(m=>Math.abs(m-target)<.2),'长滑音未到达目标音 '+target)
 if(resumed)assert.equal(notes.length,1,'续播时不应重放滑音')
 for(const {b,ts} of notes)assert(events.some(e=>e.b[0]===(0x80|ch)&&e.b[1]===b[1]&&e.ts>ts),'缺少对应停音 '+b)
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 const p=await b.newPage({viewport:{width:1440,height:1000}})
 await p.addInitScript(()=>{
  window.__midiSent=[]
  const mk=()=>({id:'k1',name:'Yamaha Digital Keyboard',manufacturer:'Yamaha',state:'connected',connection:'closed',
   open(){this.connection='open'},
   clear(){window.__midiSent.push({clear:true,b:[]})},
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
 const base=process.env.FRET_URL||'http://127.0.0.1:48631/'
 await p.goto(base)
 await p.waitForTimeout(500)
 // Small Happiness：连接 MIDI → 播放 → 键盘与本地采样并行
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
 const clickLog=selector=>p.locator(selector).evaluate(el=>{
  const i=window.__midiSent.length
  el.click()
  return window.__midiSent.slice(i)
 })
 checkReset(await clickLog('#play'),[0])
 console.log('small+midi OK',s1.on.length,'on /',s1.off.length,'off')
 // MIDI 关闭 → 采样钢琴接管（谱音对照音色升级验证）
 await p.click('#midiOut')
 await p.waitForFunction(()=>document.querySelector('#midiOut').getAttribute('aria-pressed')==='false')
 const before=await p.evaluate(()=>({sample:window.__sampleN,sent:window.__midiSent.length}))
 await p.click('#play')
 await p.waitForFunction(n=>window.__sampleN>n,before.sample,{timeout:5000})
 const s2=await p.evaluate(()=>({osc:window.__oscN,sample:window.__sampleN}))
 assert.equal(s2.osc,0,'钢琴谱音不应再走正弦振荡器: '+s2.osc)
 console.log('sampled-piano routing OK',s2.sample,'samples / 0 osc')
 // 加州旅馆：弯音 pitch bend 消息
 await p.click('#play')
 assert.equal(await p.evaluate(()=>window.__midiSent.length),before.sent,'关闭后不能继续发送 MIDI')
 await p.goto(base+'?song=hotel&version=studio')
 await p.waitForFunction(()=>window.__fretHotel?.().hotel)
 await p.click('#midiOut')
 await p.waitForFunction(()=>document.querySelector('#midiOut').getAttribute('aria-pressed')==='true')
 await p.selectOption('#mix',{index:1}) // 谱音对照
 await p.click('#play')
 await p.waitForFunction(()=>window.__midiSent.some(m=>m.b[0]===0xe0&&(m.b[1]!==0||m.b[2]!==64)),null,{timeout:6000})
 const bend=await p.evaluate(()=>window.__midiSent.filter(m=>m.b[0]===0xe0))
 assert(bend.every(m=>m.b.length===3&&m.b[1]>=0&&m.b[1]<=127&&m.b[2]>=0&&m.b[2]<=127),'bend 14 位越界')
 console.log('hotel bend OK',bend.length,'bend msgs')
 const pair=duet.filter(n=>n.bar===26&&n.slide)
 assert.deepEqual(pair.map(n=>n.voice).sort(),[0,1])
 const seek=sec=>p.locator('#seek').evaluate((el,at)=>{
  const i=window.__midiSent.length
  el.value=at
  el.dispatchEvent(new Event('input'))
  return window.__midiSent.slice(i)
 },sec)
 const early=await seek(10.96)
 checkReset(early,[0])
 assert(early.some(e=>e.b[0]===0x90&&e.b[1]===69),'双音推弦主音')
 assert(early.some(e=>e.b[0]===0x91&&e.b[1]===59),'双音保留低音')
 assert(early.some(e=>e.b[0]===0xe0&&e.b[2]>64),'主音需要推高')
 assert(!early.some(e=>e.b[0]===0xe1&&e.b[2]!==64),'低音不应随主音推高')
 const full=await seek(pair[0].t)
 checkReset(full,[0,1])
 for(const n of pair)checkSlide(full,n,false)
 const resumed=await seek((pair[0].t+pair[0].e)/2)
 checkReset(resumed,[0,1])
 for(const n of pair)checkSlide(resumed,n,true)
 checkReset(await clickLog('#midiOut'),[0,1])
 assert.deepEqual(await clickLog('#play'),[],'MIDI 已关闭，暂停不得干扰键盘')
 console.log('hotel duet slide / seek / disable OK')
 assert.deepEqual(errors.filter(e=>!/favicon/.test(e)),[],'页面错误: '+errors.join('|'))
 await b.close()
 console.log('midicheck OK')
})().catch(e=>{console.error(e.message);process.exit(1)})
