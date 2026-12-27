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
 // C 调练习 mix0 → 数字音（振荡器直接调度），不再默认换 C 调录音
 await p.waitForFunction(()=>window.freq.length>0,null,{timeout:4000})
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
 const hear=async()=>{await p.evaluate(()=>freq.length=0);await p.click('#play');await p.waitForTimeout(120);await p.click('#play');return p.evaluate(()=>freq[0])}
 const f=await hear();await seek(2.682);await p.click('#cKey');const g=await hear()
 console.log('synth Hz',f,g);assert(Math.abs(g/f-2**(2/12))<.001)
 await p.click('#homeKey');await seek(31.1);assert.deepEqual(await snap(),raw)
 await p.setViewportSize({width:640,height:850});await check()
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
