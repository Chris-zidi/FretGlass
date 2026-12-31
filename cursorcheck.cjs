// node cursorcheck.cjs [moonlight chopin bach genshin date]
// Check the visible cursor against elapsed recording seconds, not note indices.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
const cases={
 moonlight:['moonlight-live',[60,1,5,67],1],
 chopin:['chopin-full-live',[23,7,13,29],.75],
 bach:['bach',[7,1,11,12],.5],
 genshin:['genshin',[49,6,18,37],.75],
 date:['date',[2,24,25,43,44],1],
 luft:['luft',[4,17,28,37,45,46,52],.75]
}

for(const [id,chart] of Object.entries(require('./take_catalog.cjs'))){
 const bars=chart.take.group==='satie'?[9,19,39,40,68,78]:chart.bars.filter((b,i)=>b.at+.6<(chart.starts[i+1]??chart.duration)&&
  chart.notes.filter(n=>n.bar===b.bar).length<48).slice(0,4).map(b=>b.bar)
 if(bars.length)cases[id]=['takes/'+id,bars,.75]
}

function checkLine(samples,label){
 const [a,b]=[samples[0],samples.at(-1)]
 const speed=(b.x-a.x)/(b.t-a.t)
 const error=Math.max(...samples.map(s=>Math.abs(s.x-a.x-speed*(s.t-a.t))))
 assert(Number.isFinite(speed)&&speed>0,label+' cursor stopped or reversed')
 assert(error<1,label+' drifted '+error.toFixed(2)+' px from a straight time axis')
 return {error,speed}
}

async function verify(page,id){
 const [name,tests,rate]=cases[id]
 const chart=require('./'+name+'.json')
 await page.goto(site+'?song='+id)
 await page.waitForSelector('#classicalTools')
 const bars=tests.map(bar=>[bar,chart.starts[bar-1],chart.starts[bar]??chart.duration])
 const rows=await page.evaluate(bounds=>{
  const seek=document.querySelector('#seek')
  const scan=document.querySelector('#scan')
  const move=t=>{
   seek.value=t
   seek.dispatchEvent(new Event('input'))
  }
  const point=bar=>{
   const state=window.__fretClassical()
   const box=document.querySelector('#bars .now')
   if(state.bar!==bar||Number(box?.dataset.bar)!==bar)throw Error('wrong active bar at '+state.t+' s, expected '+bar)
   const rect=scan.getBoundingClientRect()
   if(!rect.width||!rect.height)throw Error('cursor is hidden')
   return {x:rect.left+rect.width/2,t:state.t}
  }
  window.cursorTest={move,point}
  return bounds.map(([bar,a,b])=>{
   const samples=[]
   for(let j=0;j<=32;j++){
    move(a+.005+j*(b-a-.010)/32)
    samples.push(point(bar))
   }
   const width=document.querySelector('#bars .now').getBoundingClientRect().width
   return {bar,width,samples}
  })
 },bars)
 let maximum=0
 for(const {bar,samples,width} of rows){
  const line=checkLine(samples,id+' bar '+bar)
  maximum=Math.max(maximum,line.error)
  const span=samples.at(-1).x-samples[0].x
  assert(width>0&&span>.86*width&&span<1.06*width,id+' bar '+bar+' traversed '+span+' px for '+width+' px')
 }
 // Exercise the animation loop as well as seeks. Compare against the
 // player's own clock so a delayed graphics frame cannot fake a rate change.
 const [bar,at,end]=bars[0]
 const windowMs=Math.min(900,(end-at-.36)*1000/rate)
 await page.evaluate(([t,r])=>{
  const speed=document.querySelector('#speed')
  speed.value=r
  speed.dispatchEvent(new Event('input'))
  speed.dispatchEvent(new Event('change'))
  window.cursorTest.move(t)
 },[at+.1,rate])
 await page.click('#play')
 await page.waitForFunction(t=>window.__fretClassical().t>t,at+.15)
 const points=await page.evaluate(async([bar,rate,windowMs])=>{
  const start=performance.now(),samples=[]
  do{
   await new Promise(requestAnimationFrame)
   const s=window.__fretClassical()
   if(!s.playing||!s.original)throw Error('original playback stopped')
   if(window.__fretAudio().rate!==rate)throw Error('unexpected playback rate')
   samples.push(window.cursorTest.point(bar))
  }while(performance.now()-start<windowMs)
  return samples
 },[bar,rate,windowMs])
 await page.click('#play')
 assert(points.length>=4&&points.at(-1).t-points[0].t>Math.min(.35,windowMs/2000)*rate,id+' insufficient playback movement')
 const live=checkLine(points,id+' playback')
 const expected=checkLine(rows[0].samples,id+' seek')
 assert(Math.abs(live.speed/expected.speed-1)<.02,id+' playback and seek disagree')
 console.log(id+' · bars '+tests.join(',')+' · seek '+maximum.toFixed(3)+' px · '+rate+'x playback '+live.error.toFixed(3)+' px')
}

// Sample the old failure case: a narrow viewport used to strand the last
// attack on a full screen. Unwrap the visual resets before measuring speed.
async function checkTurns(page,id,bar){
 const chart=require('./'+cases[id][0]+'.json')
 const a=chart.starts[bar-1],b=chart.starts[bar]??chart.duration
 await page.setViewportSize({width:510,height:850})
 try{
  const report=await page.evaluate(({a,b,bar})=>{
   const samples=[]
   const staff=document.querySelector('#staff')
   let offset=0,count=0
   for(let j=0;j<=160;j++){
    window.cursorTest.move(a+.01+j*(b-a-.02)/160)
    const {x,t}=window.cursorTest.point(bar)
    const caption=staff.querySelector('text[fill="#9ba6c4"]')?.textContent||''
    const label=caption.match(/· (\d+) \/ (\d+)$/)
    if(!label)throw Error('missing page number '+caption)
    count=Number(label[2])
    const paper=document.querySelector('#paper').getBoundingClientRect()
    const width=+staff.querySelector('svg').viewBox.baseVal.width
    offset=(Number(label[1])-1)*(width-142)*paper.width/width
    samples.push({x:x+offset,t})
   }
   return {count,samples}
  },{a,b,bar})
  assert(report.count>1)
  const line=checkLine(report.samples,id+' dense '+bar)
  console.log(id+' · 510px · bar '+bar+' · '+report.count+' screens · '+line.error.toFixed(3)+' px')
 }finally{await page.setViewportSize({width:1440,height:1000})}
}

;(async()=>{
 const ids=process.argv.slice(2)
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:1000}})
  p.setDefaultTimeout(10000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  for(const id of ids.length?ids:Object.keys(cases)){
   assert(Object.hasOwn(cases,id),'Unknown song '+id)
   await verify(p,id)
   if(id==='bach'||id==='chopin')await checkTurns(p,id,id==='bach'?4:32)
   assert.deepEqual(errors,[])
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
