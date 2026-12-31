// node luftcheck.cjs — real browser, running FretGlass server, local media only.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
const tab=id=>'#luftTools button[data-luft="'+id+'"]'
const parts=['piano','guitar','drums']
const tracks=['mix',...parts,'bass','other']

async function view(page,part){
 const piano=part==='piano'
 assert(await page.isVisible('#luftTools'),part+' controls missing')
 assert.equal(await page.isVisible('#luftStage'),!piano,part+' instrument panel')
 for(const name of ['stage','scan','listenHands']){
  assert.equal(await page.isVisible('#'+name),piano,part+' #'+name)
 }
 if(!piano){
  const art=await page.locator('#luftStage').evaluate(el=>{
   const r=el.getBoundingClientRect()
   return r.height>40&&r.width>80&&el.childElementCount>0
  })
  assert(art,part+' has an empty stage')
 }
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 assert(overflow<=1,part+' document overflow '+overflow+'px')
}

async function open(page){
 await page.goto(site+'?song=luft')
 await page.waitForSelector(tab('piano'))
 assert.equal(await page.inputValue('#luftListen'),'mix')
 await view(page,'piano')
}

async function desktop(page){
 // Inspect the browser's media element and output graph, independently of
 // app diagnostics. A moving time display alone does not prove playback.
 await page.addInitScript(()=>{
  const play=HTMLMediaElement.prototype.play
  const connect=AudioNode.prototype.connect
  const media=new Set()
  let output
  HTMLMediaElement.prototype.play=function(...args){
   media.add(this)
   return play.apply(this,args)
  }
  AudioNode.prototype.connect=function(dest,...args){
   if(dest===this.context.destination&&this instanceof AnalyserNode)output=this
   return connect.call(this,dest,...args)
  }
  window.luftProbe=()=>{
   const active=[...media].filter(a=>!a.paused&&!a.ended&&!a.muted&&a.volume>0)
   const a=active[0]
   const wave=new Float32Array(output?.fftSize??0)
   output?.getFloatTimeDomainData(wave)
   return {count:active.length,src:a?.currentSrc,rate:a?.playbackRate,time:a?.currentTime,
    position:+document.querySelector('#seek').value,signal:wave.some(v=>Math.abs(v)>.0005)}
  }
 })
 await open(page)
 await page.reload()
 await page.waitForSelector(tab('guitar'))
 assert.equal(await page.inputValue('#luftListen'),'mix')
 assert(Math.abs(+(await page.getAttribute('#seek','max'))-102.864)<.05,'unexpected recording length')
 const options=await page.locator('#luftListen option').evaluateAll(els=>els.map(e=>e.value))
 for(const name of tracks)assert(options.includes(name),'missing stem '+name)
 await page.evaluate(()=>{
  for(const [name,value] of [['seek',23],['speed',.75]]){
   const el=document.getElementById(name)
   el.value=value
   el.dispatchEvent(new Event('input'))
   el.dispatchEvent(new Event('change'))
  }
 })
 async function change(path,action){
  const start=await page.evaluate(()=>({t:+document.querySelector('#seek').value,wall:performance.now()}))
  await action()
  try{
   await page.waitForFunction(({path,start})=>{
    const s=window.luftProbe()
    return s.count===1&&s.src?.endsWith('/.local-work/'+path+'.mp3')&&s.signal&&
     s.time>start.t+.17&&s.position>start.t+.1&&Math.abs(s.position-s.time)<.18
   },{path,start})
  }catch(e){
   throw Error(path+' stopped or silent, browser reports '+JSON.stringify(await page.evaluate(()=>window.luftProbe())),{cause:e})
  }
  const s=await page.evaluate(()=>({...window.luftProbe(),wall:performance.now()}))
  assert.equal(s.rate,.75,path+' reset playback speed')
  assert.equal(+(await page.inputValue('#speed')),.75)
  assert(s.time-start.t<(s.wall-start.wall)*.00075+.3,path+' jumped ahead')
 }
 await change('luft/mix',()=>page.click('#play'))
 for(const name of ['guitar','drums','piano']){
  await change('luft/'+name,()=>page.click(tab(name)))
  assert.equal(await page.inputValue('#luftListen'),name)
  await view(page,name)
 }
 for(const name of ['bass','other','mix']){
  await change('luft/'+name,()=>page.selectOption('#luftListen',name))
  await view(page,'piano')
 }
 await page.click('#play')
 await page.waitForFunction(()=>window.luftProbe().count===0)
 const at=+(await page.inputValue('#seek'))
 await page.click(tab('guitar'))
 assert(Math.abs(+(await page.inputValue('#seek'))-at)<.05,'paused switch lost position')
 assert.equal(await page.evaluate(()=>window.luftProbe().count),0)
 assert.equal(await page.getAttribute('.lvGuitar','data-practice'),'full')
 await page.click('button[data-practice="original"]')
 const check=await page.evaluate(()=>{
  const seek=document.querySelector('#seek')
  function go(t){
   seek.value=t
   seek.dispatchEvent(new Event('input'))
  }
  go(31.12)
  const played=document.querySelectorAll('.lvNeck .lvPlayed').length
  const frets=document.querySelectorAll('.lvSlot b.lvHit').length
  go(87.18)
  const stillOn=document.querySelectorAll('.lvNeck .lvPlayed,.lvNeck .lvSoon').length
  const rest=document.querySelector('.lvTop em').textContent
  document.querySelector('[data-luft=drums]').click()
  go(14.96)
  const rolls=document.querySelectorAll('.lvSlot .lvDouble').length
  go(97.05)
  const lastChords=[...document.querySelectorAll('.lvSlot span:first-child')].map(n=>n.textContent).filter(Boolean)
  return {played,frets,stillOn,rest,rolls,lastChords}
 })
 assert.equal(check.played,3)
 assert.equal(check.frets,3)
 assert.equal(check.stillOn,0)
 assert.equal(check.rest,'吉他休止')
 assert.equal(check.rolls,1)
 assert.equal(check.lastChords.length,6)
 await page.click(tab('piano'))
 await change('luft/piano',()=>page.click('#play'))
 await change('hands/luft/left-clean',()=>page.click('#listenHands [data-hand="0"]'))
 await change('hands/luft/right-clean',()=>page.click('#listenHands [data-hand="1"]'))
 await change('hands/luft/right-clean-c',()=>page.click('#cKey'))
 await change('luft/piano-c',()=>page.click('#listenHands [data-hand=both]'))
 await page.click('#play')
 await page.click(tab('guitar'))
 assert.equal(await page.inputValue('#luftListen'),'guitar')
 assert.equal(await page.evaluate(()=>window.__fretClassical().inC),false)
 await page.click('#moonSong')
 for(const selector of ['#luftTools','#luftStage'])assert(!await page.isVisible(selector))
 for(const selector of ['#stage','#scan','#listenHands'])assert(await page.isVisible(selector))
 await page.click('#luftSong')
 await view(page,'piano')
 assert.equal(await page.inputValue('#luftListen'),'mix')
 console.log('Luft · 6 audible tracks, 0.75x, running & paused switches, reload and restoration OK')
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const errors=[]
  const watch=p=>{
   p.setDefaultTimeout(9500)
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  }
  const p=await browser.newPage({viewport:{width:1440,height:1000}})
  watch(p)
  await desktop(p)
  await p.close()
  const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  watch(mobile)
  await open(mobile)
  for(const part of ['guitar','drums','piano']){
   await mobile.tap(tab(part))
   await view(mobile,part)
   assert.equal(await mobile.inputValue('#luftListen'),part)
  }
  assert.deepEqual(errors,[])
  console.log('Luft · 390px touch tabs, no horizontal document overflow OK')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
