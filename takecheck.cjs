// Verify two different clocks and hand cues at the same written location.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const takes=require('./take_catalog.cjs')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1140,height:880}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(9000)
  await p.goto(site+'?song=satie&bar=9')
  await p.waitForSelector('#takeEdition')
  const state=()=>p.evaluate(()=>window.__fretClassical())
  assert.equal((await state()).bar,9)
  for(const id of ['satie','satie-clear']){
   await p.selectOption('#takeEdition',id)
   const chart=takes[id]
   assert.equal(chart.bars.length,78)
   const clear=id==='satie-clear'
   assert.equal(chart.notes.length,clear?451:455)
   assert.equal(chart.take.review,clear?0:1)
   const handRows=require('./recipes/satie-hands.json')
   let verified=0
   for(const {bar,beat,midi,hand} of handRows){
    const time=chart.bars[bar-1].pulse[2*beat]
    for(const m of midi){
     assert(chart.notes.some(n=>n.t===time&&n.m===m&&n.h===hand),id+' hand at '+bar+'/'+m)
     verified++
    }
   }
   assert.equal(verified,49)
   for(const [bar,beat,m] of [[24,1,50],[34,1,62],[39,0,45],[63,1,50],[64,1,52],[68,1,50],[76,2,52],[77,0,55],[78,0,50]]){
    const present=chart.notes.some(n=>n.t===chart.bars[bar-1].pulse[2*beat]&&n.m===m)
    assert.equal(present,!clear||![24,34,63,64].includes(bar),id+' bar '+bar+' key '+m)
   }
   assert.equal(chart.bars[38].chords[0],'D')
   assert.equal(chart.bars.at(-1).chords[0],'Dm')
   const checked=await p.evaluate(ns=>{
    const seek=document.querySelector('#seek')
    let count=0
    for(const at of [...new Set(ns.map(n=>n.t))]){
     seek.value=at+.006
     seek.dispatchEvent(new Event('input'))
     const {hits}=window.__fretClassical()
     const expected=ns.filter(n=>n.t===at)
     if(expected.length!==hits.length||!expected.every(n=>hits.some(([m,h,f])=>m===n.m&&n.h===h&&f>=1&&f<=5)))return [at,hits]
     count++
    }
    return count
   },chart.notes)
   assert.equal(checked,188)
  }
  await p.selectOption('#barFrom','39')
  await p.selectOption('#barTo','41')
  await p.click('#repeatRange')
  await p.waitForFunction(()=>window.__fretClassical().playing)
  await p.click('#play')
  await p.click('#listenHands [data-hand="0"]')
  await p.click('#cKey')
  await p.selectOption('#takeEdition','satie')
  const switched=await state()
  assert.equal(switched.bar,39)
  assert(switched.inC&&!switched.playing&&switched.source.endsWith('hands/satie/left-clean-c.mp3'))
  assert.equal(switched.A,takes.satie.starts[38])
  assert.equal(switched.B,takes.satie.starts[41])
  assert.equal(await p.inputValue('#barTo'),'41')
  await p.click('#homeKey')
  await p.click('#listenHands [data-hand=both]')
  await p.click('#play')
  await p.waitForFunction(()=>window.__fretClassical().t>window.__fretClassical().A+.24)
  await p.selectOption('#takeEdition','satie-clear')
  await p.waitForFunction(()=>window.__fretClassical().t>window.__fretClassical().A+.38)
  const after=await state()
  assert(after.playing&&after.bar===39&&after.source.endsWith('/satie-clear/piano.mp3'))
  await p.click('#bachSong')
  assert(!await p.isVisible('#takeEdition')&&!await p.isVisible('#takeCredit'))
  assert.deepEqual(errors,[])
  console.log('Satie · 2 x 188 groups · 49 hand differences · 9 review positions · 39/78 endings · cross-take loop, playback, C and hand routing OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
