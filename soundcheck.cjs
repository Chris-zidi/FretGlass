// Real browser output. Verify sample identity at source.start(), not just successful fetches.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
const song='sweet-memories'
const url=site+'?song='+song

async function run(browser){
 const page=await browser.newPage({viewport:{width:1440,height:1000}})
 page.setDefaultTimeout(10000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  const log=window.soundLog={pro:0,backup:0,peak:0}
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer?._pro)log.pro++
   else log.backup++
   return start.apply(this,args)
  }
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...args){
   if(dest===this.context.destination&&this instanceof AnalyserNode){
    const samples=new Float32Array(this.fftSize)
    setInterval(()=>{
     this.getFloatTimeDomainData(samples)
     for(const v of samples)log.peak=Math.max(log.peak,Math.abs(v))
    },12)
   }
   return connect.call(this,dest,...args)
  }
 })
 async function open(){
  await page.goto(url)
  await page.waitForSelector('#classicalTools')
 }
 async function listen(at,kind){
  const source=kind==='recording'
  await page.selectOption('#mix',{index:source?0:1})
  await page.locator('#seek').evaluate((el,t)=>{
   el.value=t;el.dispatchEvent(new Event('input'))
  },at)
  await page.waitForTimeout(90)
  await page.evaluate(()=>Object.assign(window.soundLog,{pro:0,backup:0,peak:0}))
  await page.click('#play')
  await page.waitForFunction(t=>window.__fretClassical().t>=t+2,at)
  const log=await page.evaluate(()=>({
   ...window.soundLog,original:window.__fretClassical().original,src:window.__fretAudio().src
  }))
  await page.click('#play')
  assert.equal(log.original,source)
  assert(log.peak>.0005&&log.peak<1,'silent or over full scale '+JSON.stringify(log))
  if(source){
   assert(log.src.endsWith('/'+song+'/performance.m4a'))
   assert.equal(log.pro+log.backup,0,'synthesis leaked into recording')
  }else{
   assert(log[kind]>0,'no '+kind+' samples scheduled')
   assert.equal(log[kind==='pro'?'backup':'pro'],0,'mixed sample banks')
  }
  console.log(kind,at,log.pro+' grand piano',log.backup+' backup','peak',log.peak.toFixed(3))
 }
 await open()
 await listen(54.2,'recording')
 await listen(54.2,'pro')
 await listen(54.2,'pro')
 await listen(78.1,'pro')
 // Hold the bank request to test cancellation, then make it unavailable.
 let release
 const delayed=new Promise(resolve=>{release=resolve})
 await page.route('**/piano-pro-bank.json',async route=>{
  await delayed
  await route.fulfill({status:404,body:''})
 })
 await open()
 await page.selectOption('#mix',{index:1})
 await page.click('#play')
 await page.click('#play')
 release()
 await page.waitForTimeout(250)
 const paused=await page.evaluate(()=>[window.__fretClassical().playing,window.soundLog.pro+window.soundLog.backup])
 assert.deepEqual(paused,[false,0],'late sample decode restarted after pause')
 await listen(54.2,'backup')
 await listen(54.2,'recording')
 assert.deepEqual(errors,[])
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
