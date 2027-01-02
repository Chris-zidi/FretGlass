// node livecheck.cjs [moonlight chopin bach genshin date] — use the running practice page.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
const songs={
 moonlight:['moonlight-live','#moonSong'],
 chopin:['chopin-full-live','#chopinSong'],
 bach:['bach','#bachSong'],
 genshin:['genshin','#genshinSong'],
 date:['date','#dateSong']
}
const takes=require('./take_catalog.cjs')
for(const [id,item] of Object.entries(takes))songs[id]=['takes/'+id,'#'+item.take.group+'Song']
const requested=process.argv.slice(2)
const selected=requested.length?requested:Object.keys(songs)
for(const id of selected)assert(Object.hasOwn(songs,id),'Unknown song '+id)

async function verify(page,id){
 const [file,button]=songs[id],chart=takes[id]||require('./'+file+'.json')
 const folder=id==='chopin'?'chopin-full':id
 const piano=folder+'/'+(chart.take?.original||'piano.mp3')
 const notes=[...chart.notes].sort((a,b)=>a.t-b.t)
 const state=()=>page.evaluate(()=>window.__fretClassical())
 const seek=at=>page.locator('#seek').evaluate((el,t)=>{
  el.value=t
  el.dispatchEvent(new Event('input'))
 },at)
 function checkSource(s,path){
  assert(s.original&&s.source.endsWith('/.local-work/'+path),id+' expected '+path+', got '+s.source)
  assert(Math.abs(s.end-chart.duration)<.002,'wrong performance length')
 }
 // A time counter alone cannot establish that a real recording reached the output.
 // Trigger near a played note, not the middle of the final chord's decay.
 async function listen(path,at){
  if(at!==undefined)await seek(Math.max(0,at-.12))
  const before=await state()
  checkSource(before,path)
  await page.click('#play')
  try{
   await page.waitForFunction(start=>{
    const s=window.__fretClassical()
    if(!s.original||s.t<=start+.2||!window.liveOutput)return false
    const a=new Float32Array(liveOutput.fftSize)
    liveOutput.getFloatTimeDomainData(a)
    return a.some(x=>Math.abs(x)>.0005)
   },before.t)
  }catch(e){
   throw new Error('No output from '+path+' near '+before.t+' s',{cause:e})
  }
  const after=await state()
  checkSource(after,path)
  assert(after.t<(at??notes[0].t)+2,'unexpected playback jump or silence in '+path)
  if(after.playing)await page.click('#play')
 }
 await page.goto(site+'?song='+id)
 await page.waitForSelector('#classicalTools')
 checkSource(await state(),piano)
 await page.reload()
 await page.waitForSelector('#classicalTools')
 const initial=await state()
 assert.equal(initial.notes,notes.length)
 assert.equal(initial.bars,chart.bars.length)
 assert.equal(initial.missing,0,'unassigned fingers')
 assert(initial.t<=notes[0].t+.001,'first note skipped')
 await listen(piano)
 await listen(piano,notes[Math.floor(notes.length/2)].t)
 await listen(piano,notes.at(-1).t)
 await seek(chart.duration-.22)
 await page.click('#play')
 await page.waitForFunction(()=>{const s=window.__fretClassical();return !s.playing&&s.t===s.end})
 const bad=await page.evaluate(bars=>{
  const seek=document.getElementById('seek')
  for(const [bar,at,meter,count] of bars){
   seek.value=at+.014
   seek.dispatchEvent(new Event('input'))
   if(meter&&(document.querySelector('#classicMeter').textContent!==meter||
      document.querySelectorAll('#classicPulse i:not([hidden])').length!==count))return bar
   if(+document.querySelector('#bars .now')?.dataset.bar!==bar||window.__fretClassical().bar!==bar||
      !document.querySelector('#classicChord').textContent||
      /NaN|undefined|Infinity/.test(document.querySelector('#staff').innerHTML+document.querySelector('#pedalLane').innerHTML))return bar
  }
 },chart.bars.map(b=>[b.bar,b.at,b.meter,b.pulse.length]))
 assert.equal(bad,undefined,id+' notation out of sync at measure '+bad)
 for(const [h,hand] of ['left','right'].entries()){
  await page.click('#listenHands [data-hand="'+h+'"]')
  const suffix=await page.inputValue('#isolation')
  assert.equal((await state()).heardHand,h)
  await listen('hands/'+folder+'/'+hand+suffix+'.mp3',notes.find(n=>n.h===h).t)
 }
 await page.click('#listenHands [data-hand="both"]')
 checkSource(await state(),piano)
 await page.click('#cKey')
 assert((await state()).inC)
 await listen(folder+'/piano-c.mp3',notes[0].t)
 await page.click('#homeKey')
 if(chart.take){
  const groups=new Map()
  for(const n of notes){
   if(!groups.has(n.t))groups.set(n.t,[])
   groups.get(n.t).push([n.m,n.h])
  }
  const mismatch=await page.evaluate(rows=>{
   const seek=document.querySelector('#seek')
   for(const [time,keys] of rows){
    seek.value=time+.006
    seek.dispatchEvent(new Event('input'))
    const {hits}=window.__fretClassical()
    if(!keys.every(([m,h])=>hits.some(([pitch,hand,f])=>pitch===m&&hand===h&&f>=1&&f<=5))){
     return {time,keys,hits}
    }
   }
  },[...groups])
  assert.equal(mismatch,undefined,id+' attack/hand mismatch '+JSON.stringify(mismatch))
 }
 const {phrase,reviewed}=require('./simplecheck.cjs')
 const rows=id==='blue-hour'?phrase.map(([t,l,r])=>[t,null,null,[l,r]]):reviewed[id]||[]
 // hits is the last frame even in a rest. Check actual onset times separately.
 const events=reviewed[id]?await page.evaluate(()=>window.__fretDynamics()):[]
 for(const [t,,attack,held=attack] of rows){
  if(attack){
   const notes=events.filter(n=>n[0]===t)
   const actual=[0,1].map(h=>notes.filter(n=>n[2]===h).map(n=>n[1]).sort((a,b)=>a-b))
   assert.deepEqual(actual,attack,id+' extra/missing attack at '+t)
  }
  await seek(t+.015)
  const {contacts:hits}=await state()
  const played=h=>hits.filter(n=>n[1]===h).map(n=>n[0]).sort((a,b)=>a-b)
  assert.deepEqual([played(0),played(1)],held,id+' extra/missing held keys at '+t)
  assert.equal(new Set(hits.map(([,h,f])=>h+'-'+f)).size,hits.length,id+' finger reuse at '+t)
 }
 if(id==='genshin'){
  const checked=await page.evaluate(notes=>{
   const seek=document.getElementById('seek')
   for(const n of notes){
    seek.value=n.t+.004
    seek.dispatchEvent(new Event('input'))
    if(!window.__fretClassical().hits.some(([m,h,f])=>m===n.m&&h===n.h&&f===n.demoFinger))return n
   }
  },notes)
  assert.equal(checked,undefined,'keyboard digit differs from video')
 }
 if(id==='date'){
  await seek(231.11)
  assert.match(await page.textContent('#classicalHint'),/泛音/)
  await page.selectOption('#classicalPart','25')
  assert.equal((await state()).bar,25)
  await page.click('#classicalLoop')
  const range=await state()
  assert(Math.abs(range.A-chart.bars[24].at)<.02&&Math.abs(range.B-chart.bars[38].at)<.02)
  if(range.playing)await page.click('#play')
  await page.selectOption('#mix',{index:2})
  await page.locator('#speed').evaluate(el=>{
   el.value='0.5'
   el.dispatchEvent(new Event('input'))
   el.dispatchEvent(new Event('change'))
  })
  await listen('date/isolated.mp3',212)
  assert.equal(await page.evaluate(()=>window.__fretAudio().rate),.5)
  await page.click('#normalRate')
  await page.click('#listenHands [data-hand="1"]')
  await page.click('#listenHands [data-hand="both"]')
  checkSource(await state(),'date/isolated.mp3')
  await page.selectOption('#mix',{index:0})
  checkSource(await state(),piano)
 }
 if(id==='moonlight'){
  for(const [part,count] of [['melody',150],['arp',800],['bass',218]]){
   await page.selectOption('#moonLayer',part)
   assert.equal((await state()).notes,count)
   assert(!await page.isVisible('#listenHands'))
   await listen(folder+'/'+part+'.mp3',notes.find(n=>n.layer===part||n.layers?.includes(part)).t)
  }
  await page.selectOption('#moonLayer','all')
  assert(await page.isVisible('#listenHands'))
  assert.equal((await state()).notes,notes.length)
  await listen(piano,notes[0].t)
 }
 await page.click('#forestSong')
 assert(!await page.isVisible('#classicalTools'))
 await page.click(button)
 if(chart.take&&chart.take.group!==id)await page.selectOption('#takeEdition',id)
 await page.waitForSelector('#classicalTools')
 checkSource(await state(),piano)
 assert.equal((await state()).bar,chart.bars[0].bar)
 console.log(id+' · '+chart.bars.length+' bars, '+notes.length+' notes, '+chart.duration+' s · recording, hands, C, reload & switch OK')
}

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
    if(dest===this.context.destination&&this instanceof AnalyserNode)window.liveOutput=this
    return connect.call(this,dest,...args)
   }
  })
  for(const id of selected){
   await verify(p,id)
   assert.deepEqual(errors,[])
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
