// Real 48631 entry. Verify audible output, not just UI progression.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:1000}})
  p.setDefaultTimeout(8500)
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await p.addInitScript(()=>{
   const connect=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(dest,...args){
    if(dest===this.context.destination&&this instanceof AnalyserNode)window.output=this
    return connect.call(this,dest,...args)
   }
   window.sampleEvents=[]
   const stop=AudioBufferSourceNode.prototype.stop
   AudioBufferSourceNode.prototype.stop=function(when){
    if(when&&this.buffer?._pro)sampleEvents.push([this.context.currentTime,when])
    return stop.call(this,when)
   }
   window.nonSilent=()=>{
    if(!window.output)return false
    const a=new Float32Array(output.fftSize)
    output.getFloatTimeDomainData(a)
    return a.some(x=>Math.abs(x)>.0005)
   }
  })
  const state=()=>p.evaluate(()=>window.__fretClassical())
  const seek=at=>p.locator('#seek').evaluate((el,x)=>{el.value=x;el.dispatchEvent(new Event('input'))},at)
  async function listen(pattern){
   const start=(await state()).t
   await p.click('#play')
   await p.waitForFunction(t=>window.__fretClassical().t>t+.25&&window.nonSilent(),start)
   const s=await state()
   assert.match(s.source,pattern)
   await p.click('#play')
  }
  async function pageCheck(chart){
   assert.equal((await state()).missing,0)
   assert.equal((await state()).bars,chart.bars.length)
   assert.equal((await state()).notes,chart.notes.length)
   const bad=await p.evaluate(starts=>{
    const seek=document.getElementById('seek')
    for(const [bar,at] of starts){
     seek.value=at+.014
     seek.dispatchEvent(new Event('input'))
     const now=document.querySelector('#bars .now')
     if(+now?.dataset.bar!==bar||window.__fretClassical().bar!==bar||
        !document.querySelector('#classicChord')?.textContent||
        /NaN|undefined|Infinity/.test(document.querySelector('#staff').innerHTML+document.querySelector('#pedalLane').innerHTML))return bar
    }
   },chart.bars.map(b=>[b.bar,b.at]))
   assert.equal(bad,undefined,'invalid notation at measure '+bad)
  }
  await p.goto(site+'?song=chopin&edition=opening')
  await p.waitForSelector('#classicalTools')
  await p.reload()
  await p.waitForSelector('#classicalTools')
  assert.equal((await state()).hits[0][0],70)
  await listen(/chopin\/piano.mp3$/)
  await p.click('#listenHands [data-hand="0"]')
  await listen(/hands\/chopin\/left(-clean)?.mp3$/)
  await p.click('#listenHands [data-hand="1"]')
  await listen(/hands\/chopin\/right(-clean)?.mp3$/)
  await p.click('#listenHands [data-hand="both"]')
  await p.click('#cKey')
  await p.selectOption('#mix',{index:3})
  await listen(/chopin\/piano-c.mp3$/)
  await p.click('#homeKey')
  await pageCheck(require('./chopin.json'))
  await p.selectOption('#chopinEdition','variation')
  assert.equal((await state()).bar,5)
  await listen(/chopin-var\/piano.mp3$/)
  await pageCheck(require('./chopin-var.json'))
  // The two performances share a melodic shape, not a clock. A fast
  // F5/G5 pair and two RH pickups must survive hand synchronization.
  const clips=require('./chopin-lessons.json')
  const rh7=chart=>chart.notes.filter(n=>n.h===1&&n.bar===7)
  const variation=rh7(require('./chopin-var.json'))
  const melody=[76,...Array(7).fill([77,79]).flat(),77,76,77,79,79,74,75,72]
  assert.deepEqual(variation.map(n=>n.m),melody)
  assert.deepEqual(rh7(clips[0]).map(n=>n.m),melody)
  assert.deepEqual([9,10,18,19].map(i=>variation[i].t),[17.783,17.828,18.658,19.251])
  for(const n of variation){
   await seek(n.t)
   assert((await state()).hits.some(([m,h,f])=>m===n.m&&h===1&&f===n.demoFinger))
  }
  await p.click('#trillLink')
  assert.equal(await p.inputValue('#chopinEdition'),'trill')
  await p.click('#trillLink')
  assert.equal((await state()).bar,7)
  await p.selectOption('#classicalPart','6')
  await p.click('#classicalLoop')
  const {A,B}=await state()
  assert.equal(A,9.162);assert.equal(B,16.576)
  await seek(B-.13)
  await p.waitForFunction(()=>window.__fretClassical().t<11&&window.nonSilent())
  await p.click('#play')
  await p.click('#trillLink')
  await p.setViewportSize({width:820,height:1180})
  for(const [i,c] of clips.entries()){
   if(i)await p.click('#clipNext')
   assert.equal(await p.inputValue('#chopinEdition'),c.id)
   assert.equal(await p.isVisible('#listenHands'),c.twoHands)
   assert.equal(await p.isVisible('#left'),c.twoHands)
   assert.equal(await p.locator('#classicalPart option').count(),c.steps.length)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await listen(new RegExp('chopin-'+c.id+'/piano[.]mp3$'))
   await pageCheck(c)
   for(const [j,s] of c.steps.entries()){
    await p.selectOption('#classicalPart',String(j))
    assert.equal((await state()).t,j?s.at:0)
    assert.equal(await p.textContent('#classicalHint'),s.hint)
    if(!c.twoHands)assert(await p.locator('#staff .clipGap').count()>0)
   }
   if(c.id==='trill'){
    await p.click('#classicalLoop')
    assert.equal((await state()).A,c.steps[1].at)
    await seek(c.duration-.12)
    await p.waitForFunction(()=>window.__fretClassical().t<3&&window.nonSilent())
    await p.click('#play')
    await p.click('#clipLoop')
    assert.equal((await state()).A,0);assert.equal((await state()).B,c.duration)
    await p.click('#play')
   }
   if(c.twoHands){
    for(const [h,side] of ['left','right'].entries()){
     await seek(c.starts[0])
     await p.click('#listenHands [data-hand="'+h+'"]')
     await listen(new RegExp('/hands/chopin-'+c.id+'/'+side+'(-clean)?[.]mp3$'))
    }
    await p.click('#listenHands [data-hand="both"]')
   }
   if(c.id==='run'){
    assert.equal(c.groups.length,12)
    for(const [j,t] of c.groups.entries()){
     await seek(t+.003)
     assert.equal(await p.textContent('#classicPulse .on'),String(j+1))
    }
    await p.selectOption('#mix',{index:1})
    await listen(/^sample$/)
   }
  }
  await p.click('#cKey')
  await p.selectOption('#mix',{index:3})
  await seek(0)
  await listen(/chopin-home\/piano-c.mp3$/)
  console.log('Nocturne · 23 RH attacks, 9 source clips, step & clip loops, 10 hand stems and 12 counted groups OK')
  await p.setViewportSize({width:1440,height:1000})
  await p.selectOption('#chopinEdition','score')
  await pageCheck(require('./chopin-score.json'))
  await p.selectOption('#classicalPart','32')
  await listen(/^sample$/)
  await seek(180)
  assert.equal((await state()).bar,32)
  assert(!/NaN|undefined/.test(await p.innerHTML('#pedalLane')))
  console.log('Nocturne · source, both stems, C, variation loop, 34 bars & cadenza OK')
  await p.click('#moonSong')
  await p.selectOption('#moonEdition','score')
  await pageCheck(require('./moonlight.json'))
  await p.selectOption('#classicalPart','5')
  assert.equal(await p.locator('#staff .firstSignature text').count(),8)
  assert.equal(await p.locator('#staff .triplet').count(),8)
  assert(await p.locator('#staff .durationDot').count()>0)
  await p.click('#cKey')
  assert.equal((await state()).hits[0][0],36)
  await p.click('#homeKey')
  await p.selectOption('#moonLayer','melody')
  assert.equal((await state()).notes,150)
  assert.equal((await state()).hits[0][0],68)
  assert.equal(await p.isVisible('#listenHands'),false)
  await listen(/^sample$/)
  for(const [layer,count] of [['bass',218],['arp',800],['all',1144]]){
   await p.selectOption('#moonLayer',layer)
   assert.equal((await state()).notes,count)
   await listen(/^sample$/)
  }
  await p.selectOption('#classicalPart','60')
  await p.click('#listenHands [data-hand="0"]')
  await listen(/^sample$/)
  await p.click('#listenHands [data-hand="both"]')
  await p.click('#play')
  await p.waitForFunction(()=>window.sampleEvents.some(([now,until])=>now>12&&until>now)&&window.nonSilent(),null,{timeout:20000})
  await p.click('#play')
  await p.click('#forestSong')
  assert.equal(await p.isVisible('#classicalTools'),false)
  assert.equal(await p.isVisible('#forestTools'),true)
  await p.click('#chopinSong')
  assert.equal((await state()).bar,1)
  assert.deepEqual(errors,[])
  console.log('Moonlight · 69 bars, 1144 keys, 150/218/800 voices, transpose, late samples & switch OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
