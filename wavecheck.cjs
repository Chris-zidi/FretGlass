const {chromium}=require('playwright-core'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1280,height:950}})
 p.on('pageerror',e=>console.log(e.message))
 await p.addInitScript(()=>{
  window.audioSamples=[];window.checks=[]
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...rest){
   if(dest===this.context.destination&&this instanceof AnalyserNode){
    connect.call(this,window.tap)
   }
   return connect.call(this,dest,...rest)
  }
 })
 const build=fs.readFileSync('build.cjs','utf8').split('const {Midi}')[0]
 const probe=`if(playing&&!piano){
  const n=frames[index].hit[0],tip=actors[0]?.chains[n.finger]?.at(-1).b.getWorldPosition(v())
  checks.push([t,index,n.f,n.s,tip?tip.distanceTo(v(fx(n.f),sy(n.s)+stretch(n),.56)):999,ui.onset.textContent,ctx.sampleRate,origin,offset,ctx.currentTime])
 }`
 const patched=fs.readFileSync('score.js','utf8').replace('r.render(world,cam)',probe+';r.render(world,cam)')
 let source
 const proxy={...fs,readFileSync:(n,...a)=>n==='score.js'?patched:fs.readFileSync(n,...a)}
 new Function('require',build.replace('const fs=require(\'fs\')','const fs=require("fs")').replace("outfile:'player.js'","outfile:'.local-work/wave.js'"))(n=>n==='fs'?proxy:require(n))
 await p.route('**/player.js',r=>r.fulfill({path:'.local-work/wave.js',contentType:'text/javascript'}))
 await p.route('http://localhost:48231/**',route=>{
 const rel=new URL(route.request().url()).pathname.slice(1)
 if(rel==='player.js')return route.fulfill({path:'.local-work/wave.js',contentType:'text/javascript'})
 if(!['index.html','stage.css','node_modules/@coderline/alphatab/dist/font/Bravura.woff2','red-swan.mp3'].includes(rel))return route.abort()
 return route.fulfill({path:rel})
 })
 await p.goto('http://localhost:48231/index.html')
 await p.click('#red');await p.selectOption('#mix',{index:1})
 await p.evaluate(async()=>{
  const context=window.testAudio=new AudioContext()
  await context.suspend()
  const code="class Tap extends AudioWorkletProcessor{process(inputs){let a=inputs[0][0];this.port.postMessage([currentFrame,...(a||new Float32Array(128))]);return true}}registerProcessor('tap',Tap)"
  await context.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'})))
  window.tap=new AudioWorkletNode(context,'tap')
  tap.port.onmessage=e=>audioSamples.push(e.data)
  tap.connect(context.destination)
  window.AudioContext=function(){return context}
 })
 await p.click('#play')
 await p.waitForTimeout(30200)
 const info=await p.evaluate(()=>({checks,audioSamples}))
 fs.writeFileSync('.local-work/test.json',JSON.stringify(info))
 console.log(info.checks.length,info.audioSamples.length)
 }finally{await browser.close()}
})()



