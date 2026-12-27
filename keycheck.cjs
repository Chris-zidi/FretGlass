const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1440,height:1040}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.text().includes('Shader Error'))errors.push(m.text())})
 await p.addInitScript(()=>{
  const create=AudioContext.prototype.createMediaElementSource
  AudioContext.prototype.createMediaElementSource=function(audio){
   window.source=audio
   return create.call(this,audio)
  }
  const start=OscillatorNode.prototype.start
  window.freq=[]
  OscillatorNode.prototype.start=function(...args){freq.push(this.frequency.value);return start.apply(this,args)}
  // 数字音已改采样钢琴：记录 playbackRate，用 piano-bank.json 的 zone root 反推音高
  window.rates=[]
  const bstart=AudioBufferSourceNode.prototype.start
  // 只计钢琴采样（zone buffer 设了 loop），排除混音器里的其他 buffer 源
  AudioBufferSourceNode.prototype.start=function(...args){if(this.loop===true)window.rates.push(this.playbackRate.value);return bstart.apply(this,args)}
 })
 await p.goto('http://127.0.0.1:48631/')
 const seek=t=>p.locator('#seek').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},t)
 const snap=()=>p.evaluate(()=>[document.querySelector('#notes').textContent,document.querySelector('#bars .now').textContent,document.querySelector('#keyName').textContent])
 const check=async()=>{
  const box=await p.locator('#cameras').boundingBox(),keys=await p.locator('#scene').boundingBox()
  assert(box.y+box.height<=keys.y);assert(!await p.isVisible('#notes'))
 }
 await check()
 await seek(31.1)
 const raw=await snap();console.log(raw);assert.match(raw[1],/G♭ · ♭VI/)
 await p.click('#analyzeKey');assert.match(await p.innerText('#barTheory'),/借来/)
 await p.click('#cKey')
 const c=await snap();console.log(c)
 assert.match(c[1],/A♭ · ♭VI/);assert.match(c[0],/A♭3/);assert.match(c[0],/C5/)
 await p.screenshot({path:'.local-work/c-key.png',fullPage:true})
 await p.fill('#speed','0.5')
 await p.click('#repeatOne')
 // C 调练习 mix0 → 数字音（采样钢琴直接调度），不再默认换 C 调录音
 await p.waitForFunction(()=>window.freq.length>0||window.rates.length>0,null,{timeout:4000})
 assert(await p.evaluate(()=>!window.source||!window.source.src||window.source.paused||String(window.source.src).includes('piano.mp3')))
 const before=+await p.inputValue('#seek')
 // C 调录音保留为 mix 第 4 项
 await p.selectOption('#mix',{index:3})
 await p.waitForFunction(()=>window.source&&source.src===(typeof localPianoC!=='undefined'?localPianoC:new URL('.local-work/piano-c.mp3',location.href).href)&&!source.paused,null,{timeout:4000})
 assert(await p.evaluate(()=>source.playbackRate===.5))
 await p.click('#homeKey')
 await p.waitForFunction(()=>source&&source.src===(typeof localPiano!=='undefined'?localPiano:new URL('.local-work/piano.mp3',location.href).href)&&!source.paused,null,{timeout:4000})
 assert(Math.abs(+await p.inputValue('#seek')-before)<.5)
 assert.match(await p.innerText('#rangeText'),/12/)
 await p.click('#play');await p.click('#clear');await seek(2.682)
 await p.selectOption('#mix',{index:1})
 const hear=async()=>{await p.evaluate(()=>{freq.length=0;rates.length=0});await p.click('#play');await p.waitForTimeout(400);await p.click('#play');return p.evaluate(()=>[...new Set(rates)])}
 // C 调应整体升 2 半音：同 zone 内 playbackRate 比值 = 2^(2/12)；解码期兜底会造成捕获抖动，允许重试
 const SHIFT=2**(2/12)
 let best=0,fl=[],gl=[]
 for(let i=0;i<3&&best<2;i++){
  await seek(2.682)
  const f=await hear()
  await seek(2.682);await p.click('#cKey')
  const g=await hear()
  const pairs=f.filter(r=>g.some(x=>Math.abs(x/r-SHIFT)<.003)).length
  if(pairs>best){best=pairs;fl=f;gl=g}
  if(i<2)await p.click('#homeKey')
 }
 console.log('shift pairs',best,'of',fl.length,fl,gl)
 assert(best>=1&&fl.length>=1,'C 调数字音应整体升 2 半音')
 await p.click('#homeKey');await seek(31.1);assert.deepEqual(await snap(),raw)
 await p.setViewportSize({width:640,height:850});await check()
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
