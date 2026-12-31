// node gripcheck.cjs — compare every displayed stroke with the practice data.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const {tracks,changes,capo}=require('./luft_practice.cjs')
const raw=require('./luft-guitar.json')
const {auditLuft}=require('./gripaudit.cjs')
const url=(process.env.FRET_URL||'http://127.0.0.1:48631/')+'?song=luft&view=guitar&bar=1'
function audit(){
 auditLuft()
 assert.deepEqual(tracks.original.flatMap(g=>g.notes),raw.notes)
 const actual=tracks.actual.flatMap(g=>g.notes)
 assert.equal(actual.length,662)
 actual.forEach(({s,f,t,e,m},i)=>{
  assert.equal(raw.tuning[s-1]+capo+f,m)
  const n=raw.notes[i]
  assert.deepEqual([t,e,m],[n.t,n.e,n.m])
 })
 assert.equal(tracks.actual.length,236)
 assert.equal(tracks.full.length,109)
 for(const [key,groups] of Object.entries(tracks)){
  for(const g of groups){
   assert.equal(new Set(g.notes.map(n=>n.s)).size,g.notes.length)
   assert(g.e>g.t&&g.notes.every(n=>n.f>=0&&n.f<=12))
   if(['2','3'].includes(key))assert.equal(g.notes.length,+key)
  }
 }
 assert.deepEqual(tracks.actual[0].notes.map(n=>[n.s,n.f]),[[1,3],[2,3],[3,0]])
 assert.deepEqual(changes[0].hold,[{finger:3,f:3,strings:[2]}])
 assert(!changes.at(-1).hold.length)
 for(const [i,c] of changes.entries()){
  const expected=c.notes.filter(n=>n.finger&&changes[i+1]?.notes.some(x=>x.finger===n.finger&&x.s===n.s&&x.f===n.f))
  assert(c.hold.every(h=>h.strings.every(s=>expected.some(n=>n.s===s&&n.finger===h.finger))))
  assert(tracks.full.some(g=>g.t===c.at))
 }
}
async function verifyPage(p){
 await p.goto(url)
 await p.waitForSelector('.gc')
 assert.equal(await p.getAttribute('.lvGuitar','data-practice'),'full')
 assert.match(await p.innerText('.gcAdvice b'),/无名指 2弦3品/)
 assert.equal(await p.innerText('.gcNext strong'),'D/C')
 await p.click('#next')
 assert.equal(+(await p.inputValue('#seek')),tracks.full[1].t)
 await p.click('#prev')
 await p.click('button[data-practice=partial]')
 assert.equal(await p.locator('.lvGhost').count(),2)
 assert.equal(await p.locator('.lvPlayed').count(),3)
 const checked=await p.evaluate(({tracks,changes})=>{
  const seek=document.querySelector('#seek')
  const go=t=>{seek.value=t;seek.dispatchEvent(new Event('input'))}
  const level=id=>document.querySelector('button[data-practice='+id+']').click()
  const text=q=>document.querySelector(q).textContent
  const count=q=>document.querySelectorAll(q).length
  const pretty=s=>s.replaceAll('b','♭').replaceAll('#','♯')
  let hits=0
  for(const [key,groups] of Object.entries(tracks)){
   level(['full','original'].includes(key)?key:'partial')
   if(!['full','original'].includes(key))document.querySelector('button[data-strings="'+key+'"]').click()
   for(const {t,notes} of groups){
    go(t)
    const spots=Array.from(document.querySelectorAll('.lvNeck span b'))
    const ok=notes.every(n=>spots[(n.s-1)*13+n.f].classList.contains('lvPlayed'))
    if(!ok||count('.lvPlayed')!==notes.length||count('.lvSlot .lvHit')!==notes.length)
     throw Error([key,t,'neck/TAB',count('.lvPlayed'),count('.lvSlot .lvHit'),notes.length].join(' '))
    hits++
   }
  }
  level('full')
  for(const shape of changes){
   go(shape.at)
   if(text('.gcShape strong')!==pretty(shape.name)||text('.lvTop strong')!==pretty(shape.chord))
    throw Error('wrong shape '+shape.bar+' '+shape.name)
   if(count('.lvHold')!==shape.hold.flatMap(h=>h.strings).length)throw Error('anchor '+shape.at)
  }
  go(87.18)
  if(!text('.lvTop em').includes('可选伴奏'))throw Error('tail was not labelled')
  level('partial')
  go(87.18)
  if(count('.lvPlayed')||count('.lvHit'))throw Error('phantom guitar')
  return hits
 },{tracks,changes})
 console.log('Luft · '+checked+' attacks, 74 grips, TAB and neck OK')
 await p.click('button[data-practice=full]')
 await p.locator('#seek').evaluate(el=>{el.value=.063;el.dispatchEvent(new Event('input'))})
 await p.selectOption('#luftListen','guide')
 await p.click('#play')
 await p.waitForFunction(()=>document.querySelector('#level').value>.02)
 for(const id of ['partial','original','full']){
  const a=+(await p.inputValue('#seek'))
  await p.click('button[data-practice='+id+']')
  await p.waitForFunction(a=>+document.querySelector('#seek').value>a+.1&&document.querySelector('#level').value>.02,a)
  assert.equal(await p.inputValue('#luftListen'),'guide')
 }
 await p.selectOption('#luftListen','guitar')
 await p.waitForFunction(()=>window.__fretAudio().src.endsWith('luft/guitar.mp3')&&document.querySelector('#level').value>.02)
 await p.click('#play')
 const at=await p.inputValue('#seek')
 await p.click('button[data-practice=partial]')
 assert.equal(await p.inputValue('#seek'),at)
 assert.equal(await p.inputValue('#luftListen'),'guitar')
 await p.click('[data-luft=piano]')
 assert(await p.isVisible('#stage'))
}
;(async()=>{
 audit()
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:940}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(10000)
  await verifyPage(p)
  const m=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  m.on('pageerror',e=>errors.push(e.message))
  await m.goto(url+'&mode=partial&strings=3')
  await m.tap('button[data-strings="2"]')
  assert.equal(await m.locator('.lvPlayed').count(),2)
  assert.equal(await m.locator('.lvGhost').count(),3)
  assert(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await m.tap('.lvSlot.lvHalf')
  assert(+(await m.inputValue('#seek'))>.95)
  assert.deepEqual(errors,[])
  console.log('Luft · steel demo, switching, neck, mobile touch and navigation OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
