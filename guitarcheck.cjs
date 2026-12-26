const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const source=process.argv[2]&&require('./board-midi.cjs')(path.resolve(process.argv[2]))
const url='http://127.0.0.1:48631/?song=red'
async function check(){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:960}})
  p.setDefaultTimeout(7000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(url)
  await p.waitForSelector('#neck [data-fret]')
  if(source){
   await p.setInputFiles('#file',source)
   await p.waitForFunction(n=>document.querySelector('#song').textContent===n,path.basename(source))
   if(path.basename(source)==='Guitar.mid'&&path.basename(path.dirname(path.dirname(source)))==='boards'){
    assert.equal(await p.locator('#mode').evaluate(e=>e.selectedIndex),0)
    await p.locator('#progression button:enabled').filter({hasNotText:'—'}).first().click()
    assert.match(await p.textContent('#chordSource'),/BTC/)
    await p.evaluate(()=>{document.querySelector('#seek').value=0;document.querySelector('#seek').oninput()})
   }
   if(await p.locator('#mode').evaluate(e=>e.selectedIndex!==0))await p.selectOption('#mode',{index:0})
   await p.waitForSelector('#neck [data-fret]')
  }
  for(const el of ['#scene canvas','#cameras','#stage','#notes'])assert.equal(await p.isVisible(el),false,el)
  const stats=await p.evaluate(()=>{
   const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
   const seek=$('#seek'),count=Number($('#boardCounter').textContent.split('/').at(-1))
   const frets=()=>all('#neck [data-fret]').map(n=>n.dataset.string+'-'+n.dataset.fret)
   const svg=$('#neck svg'),anchor=$('#neck text'),pos=new Set(),displays=[],zones=new Set()
   for(let j=0;j<Math.min(count,2500);j++){
    if(j)$('#next').click()
    if(svg!==$('#neck svg'))throw Error('Fingerboard remounted')
    const r=anchor.getBoundingClientRect()
    pos.add([r.x,r.y].join())
    const lights=frets()
    if(!lights.length)throw Error('No attack at '+seek.value)
    displays.push(lights)
    zones.add($('#zone').textContent)
   }
   return {count,anchors:pos.size,displays,zones:zones.size}
  })
  assert(stats.count>0)
  assert.equal(stats.anchors,1,'Fret labels moved during playback')
  const goto=at=>p.evaluate(at=>{
   const seek=document.querySelector('#seek')
   seek.value=at;seek.oninput()
   return document.querySelector('#neck [data-zone]').getAttribute('d')
  },at)
  if(!source){
   const {rows}=require('./lead.json')
   const display=n=>[n.s+'-'+n.f]
   assert.deepEqual(stats.displays,rows.map(display))
   const paths=[]
   for(let i=0;i<=10;i++)paths.push(await goto(11.163+i*.022))
   assert.equal(new Set(paths).size,11,'Position snapped during shift')
   assert.equal(await goto(11.273),paths[5],'Backward seek failed to reproduce in-between pose')
   const pos=async at=>{
    await goto(at)
    return p.locator('#neck [data-fret]').evaluate(c=>{
     const m=c.parentNode.transform.baseVal.getItem(0).matrix
     return [m.e,m.f,+c.dataset.fret,c.parentNode.querySelector('text').textContent]
    })
   }
   const base=await pos(11.58),peak=await pos(11.65),returned=await pos(11.725)
   assert.deepEqual(base,returned)
   assert.equal(base[0],peak[0]);assert(peak[1]>base[1])
   assert.equal(peak[2],16);assert.equal(peak[3],'2');assert.equal(base[3],'1')
   assert.equal((await pos(8.37))[3],'3')
   assert.equal((await pos(15.56))[3],'1')
   assert.equal(await p.getAttribute('#seek','max'),'32')
   assert.deepEqual((await pos(28.58)).slice(2),[15,'7'])
   assert.equal(await p.locator('#neck [data-harmonic]').count(),1)
   assert.match(await p.textContent('#detail'),/泛音/)
   assert.match(await p.textContent('#interval'),/7.*大三音/)
   assert.equal(await p.textContent('#harmony'),'5 · 7 · 2')
   assert.deepEqual((await p.locator('#diagram [data-degree]').allTextContents()).sort(),['2','5','7'])
   assert.equal(await p.locator('#neck text[data-pc]').evaluateAll(els=>els.every(e=>/^[♯♭]?[1-7]$/.test(e.textContent))),true)
   await goto(30.18)
   assert.equal(await p.textContent('#voicing'),'F')
   assert.match(await p.textContent('#interval'),/7.*九音/)
   assert.equal(await p.textContent('#harmony'),'6 · ♯1 · 3')
   await p.screenshot({path:'.local-work/red-review/tail.png'})
   await goto(31.06)
   assert.equal(await p.locator('#neck [data-fret]').count(),0)
   const from=await pos(12.02),mid=await pos(12.044),to=await pos(12.095)
   assert(from[0]>mid[0]&&mid[0]>to[0]);assert.equal(from[1],to[1])
   assert.deepEqual([from[2],mid[2],to[2]],[15,14,13])
   for(const at of [11.23,14.93,15.06]){
    await goto(at);assert.equal(await p.locator('#neck [data-fret]').count(),0,'Note stuck at '+at)
   }
   assert.match(await p.textContent('#motifList'),/下行模进/)
   await p.selectOption('#version',{index:1})
   assert.match(await p.textContent('#boardCounter'),/78$/)
   await p.selectOption('#version',{index:0})
   await goto(13.25)
   assert(await p.isVisible('#neck [data-preview]'))
   for(const [name,a,b] of require('./lead.json').drills){
    await p.locator('[data-drill="'+name+'"]').click()
    const bounds=await p.evaluate(()=>[window.__fretAudio().rate,+document.querySelector('#a').textContent.slice(2),+document.querySelector('#b').textContent.slice(2)])
    assert.deepEqual(bounds,[.35,a,b])
    await p.waitForFunction(a=>+document.querySelector('#seek').value>a+.035,a)
    await p.click('#play')
   }
   await p.click('#runLoop')
   await p.waitForFunction(()=>Number(document.querySelector('#seek').value)>11.60)
   const live=await p.evaluate(()=>[document.querySelector('#speed').value,window.__fretAudio().rate,document.querySelector('#mix').selectedIndex])
   assert.deepEqual(live,['0.5',.5,0])
   await goto(15.71)
   assert.match(await p.textContent('#playedName'),/1/)
   await p.waitForFunction(()=>+document.querySelector('#seek').value<12)
   await p.click('#neck')
   const paused=await p.inputValue('#seek')
   await p.waitForTimeout(130)
   assert.equal(await p.inputValue('#seek'),paused)
   await p.click('#clear')
   await p.click('#progression button:nth-child(4)')
   assert.equal(await p.textContent('#voicing'),'D♭')
   await goto(11.65)
   console.log('5 drills 0.35x · harmonic G6 · movable do · slide · release · Shift 11/11 · bend · seek · Red Swan audio 0.50x · A/B · pause · D♭ OK')
  }else await goto(0)
  fs.mkdirSync('.local-work',{recursive:true})
  const shot='.local-work/board-'+(source?'import':'red')+'.png'
  await p.screenshot({path:shot})
  console.log('Fixed board OK',JSON.stringify({groups:stats.count,checked:stats.displays.length,zones:stats.zones,coordinates:stats.anchors,preview:shot}))
  if(!source){
   await p.click('#show')
   await p.waitForSelector('#exitShow')
   assert(await p.isVisible('#neck svg'))
   await p.click('#exitShow')
   await p.click('#love')
   await p.waitForSelector('#scene canvas')
   assert.equal(await p.isVisible('#neck'),false)
   await p.click('#guitar')
   await goto(2)
   assert(await p.locator('#neck [data-fret]').count()>1,'GP simultaneous notes')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
