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
   if(dest===this.context.destination&&this instanceof GainNode){
    if(!window.tap){
     const tap=window.tap=this.context.createScriptProcessor(1024,1,1)
     tap.onaudioprocess=e=>audioSamples.push([e.playbackTime,...e.inputBuffer.getChannelData(0)])
     connect.call(tap,dest)
    }
    connect.call(this,window.tap)
   }
   return connect.call(this,dest,...rest)
  }
 })
 const build=fs.readFileSync('build.cjs','utf8').split('const {Midi}')[0]
 const probe=`if(playing&&!piano){
  const n=frames[index].hit[0],tip=digits[n.finger-1]?.tip.position
  checks.push([t,index,n.f,n.s,tip?tip.distanceTo(v(fx(n.f),sy(n.s),.56)):0,ui.onset.textContent,ctx.sampleRate,origin,offset,ctx.currentTime])
 }`
 const patched=fs.readFileSync('score.js','utf8').replace('r.render(world,cam)',probe+';r.render(world,cam)')
 let source
 const proxy={...fs,readFileSync:(n,...a)=>n==='score.js'?patched:fs.readFileSync(n,...a)}
 new Function('require',build.replace('const fs=require(\'fs\')','const fs=require("fs")').replace("outfile:'player.js'","outfile:'.local-work/wave.js'"))(n=>n==='fs'?proxy:require(n))
 await p.route('**/player.js',r=>r.fulfill({path:'.local-work/wave.js',contentType:'text/javascript'}))
 await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
 await p.selectOption('#mix',{index:1})
 await p.click('#play')
 await p.waitForTimeout(30200)
 const info=await p.evaluate(()=>({checks,audioSamples}))
 fs.writeFileSync('.local-work/test.json',JSON.stringify(info))
 console.log(info.checks.length,info.audioSamples.length)
 }finally{await browser.close()}
})()
