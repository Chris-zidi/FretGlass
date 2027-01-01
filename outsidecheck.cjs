// node outsidecheck.cjs [--table] — tablet gestures, attack identity, teaching and audio.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const practice=require('./luft_practice.cjs')
const {planExcursions,comparePoints}=require('./grip_excursions.cjs')
const review=require('./luft-outside.json')
const url=(process.env.FRET_URL||'http://127.0.0.1:48631/')+'?song=luft&view=guitar&outside='
const plans=planExcursions(practice)
const groups=practice.tracks.actual
const names=['空弦','食指','中指','无名指','小指']
const data=groups.flatMap((g,i)=>g.notes.filter(n=>n.outside).map(n=>{
 const plan=plans[i],shape=practice.at(g.t),point=plan.points.find(p=>p.s===n.s&&p.f===n.f)
 const proof=review.notes.find(r=>r.strokeId===n.strokeId&&r.m===n.m)
 assert(proof&&point&&proof.t===n.t&&proof.bar===shape.bar)
 assert.equal(proof.alternatives.length,0)
 return {s:n.s,f:n.f,t:n.t,m:n.m,bar:shape.bar,chord:shape.chord,home:shape.name,
  finger:names[point.finger],status:proof.status,reason:proof.reason,stroke:n.strokeId}
}))
function audit(){
 assert.equal(data.length,153)
 assert.equal(new Set(data.map(n=>n.stroke)).size,97)
 assert.equal(data.filter(n=>n.f===0).length,31)
 assert.equal(data.filter(n=>n.status==='supported').length,41)
 for(const [i,p] of plans.entries()){
  for(const n of groups[i].notes)assert(p.points.some(q=>n.f===q.f&&n.s===q.s))
  for(const [d,before,after] of [[p,p.home,p.points],[p.enter,plans[i-1]?.points||p.home,p.points],[p.exit,p.points,plans[i+1]?.points||p.home]]){
   for(const n of d.hold){
    const hit=x=>x.finger===n.finger&&x.s===n.s&&x.f===n.f
    assert(n.f&&before.some(hit)&&after.some(hit),'invalid anchor '+(i+1))
    assert(!d.release.some(x=>x.finger===n.finger))
   }
  }
 }
 for(let i=9;i<15;i++)assert.deepEqual([...new Set(plans[i].enter.hold.map(p=>p.finger))].sort(),[10,14].includes(i)?[1,2,3,4]:[1,2,3])
 assert.deepEqual(plans[11].enter.release.map(n=>n.finger),[4])
 assert.deepEqual(plans[196].release.map(n=>n.finger),[4])
 assert.deepEqual(plans[196].move,[])
 assert.deepEqual(plans[215].release.map(n=>n.finger),[4])
 assert(plans[21].shift&&plans[226].shift)
 const p=plans[9].points
 const partial=p.map(n=>({s:n.s,f:n.f,finger:n.finger}))
 assert(!comparePoints(p,partial).hold.some(n=>n.finger===1),'barre shrank')
}
function table(rows){
 const fs=require('node:fs'),path=require('node:path')
 const output=path.join(__dirname,'.local-work','luft','evidence','鲁夫特空港-153个手型外音.csv')
 const values=[['序号','小节','拨弦组','秒','原和弦','夹一品手型','弦','相对品','建议指法','从和弦留指','从和弦落指','回原手型','接上一拨留指','接上一拨动作','接下一拨','吉他分轨证据','判断依据','练习页']]
 data.forEach((n,i)=>values.push([i+1,n.bar,n.stroke,n.t,n.chord,n.home,n.s,n.f,n.finger,
  ...rows[i].home,...rows[i].line,n.status==='supported'?'支持较强':'待核',n.reason,url+(i+1)]))
 fs.mkdirSync(path.dirname(output),{recursive:true})
 fs.writeFileSync(output,'\ufeff'+values.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
 console.log(output)
}
async function inspect(page,width){
 await page.setViewportSize({width,height:900})
 return page.evaluate(data=>{
  const q=s=>document.querySelector(s),select=q('.gx select')
  const top=()=>q('.lvNeck').getBoundingClientRect().top+scrollY
  const inspectMode=mode=>{
   q('[data-gx="'+mode+'"]').click()
   return [...document.querySelectorAll('.gxText span')].map(s=>s.textContent)
  }
  const before=top()
  const rows=data.map((n,i)=>{
   select.selectedIndex=i;select.dispatchEvent(new Event('change'))
   const target=document.querySelectorAll('.lvNeck span b')[(n.s-1)*13+n.f]
   const fail=where=>{throw Error('outside '+(i+1)+' '+where)}
   if(Math.abs(+q('#seek').value-n.t)>.001||!target.matches('.gxFocus.lvPlayed'))fail('seek')
   if(!q('.gxProof').textContent.includes(n.reason))fail('evidence')
   if(!q('.gxCard:nth-child(2) span').textContent.includes(n.finger))fail('finger')
   if(!q('.gxChosen.gcOn'))fail('focus')
   if(![...document.querySelectorAll('.gxTab.lvHit')].some(d=>d.textContent===String(n.f)))fail('TAB')
   const home=inspectMode('home'),line=inspectMode('line')
   if(!home[2].startsWith('回 '))fail('return')
   for(const el of document.querySelectorAll('.gxText,.gxCard,.gx,.gxTools,.gxPanel')){
    if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)fail('overflow '+el.className)
   }
   if(Math.abs(top()-before)>1)fail('jump')
   return {home,line}
  })
  const seek=q('#seek')
  seek.value=0;seek.dispatchEvent(new Event('input'))
  if(Math.abs(top()-before)>1)throw Error('board moved during rest')
  return rows
 },data)
}
async function playback(page){
 await page.goto(url+'2&listen=guide')
 await page.waitForSelector('.gxChosen')
 await page.click('[data-gx=hear]')
 await page.waitForFunction(()=>window.lastPluck>0)
 assert.equal(await page.evaluate(()=>window.lastPluck),70)
 await page.click('[data-gx=next]')
 assert.equal(await page.inputValue('.gx select'),'2')
 await page.click('[data-gx=hear]')
 assert.equal(await page.evaluate(()=>window.lastPluck),55)
 await page.click('[data-gx=loop]')
 const phase=label=>page.waitForFunction(label=>document.querySelector('.gx').dataset.phase===label,label)
 await phase('before')
 assert.equal(await page.inputValue('#speed'),'0.65')
 assert.equal(await page.inputValue('#luftListen'),'guitar')
 await phase('land')
 await phase('after')
 await phase('before')
 assert.equal(await page.inputValue('.gx select'),'2')
 await page.click('[data-gx=loop]')
 assert.equal(await page.inputValue('#speed'),'1')
 assert.equal(await page.inputValue('#luftListen'),'guide')
 assert.equal(+(await page.inputValue('#seek')),2.343)
 assert.equal(await page.evaluate(()=>window.__fretClassical().playing),false)
 await page.click('button[data-practice=original]')
 assert(!(await page.isVisible('.gx')))
 assert.equal(await page.locator('.gxTab').count(),0)
}
;(async()=>{
 audit()
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  page.setDefaultTimeout(7500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(zones=>{
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
    const zone=zones.find(z=>z.size===this.buffer.length)
    if(zone)window.lastPluck=Math.round(zone.root+12*Math.log2(this.playbackRate.value)-zone.cents/100)
    return start.apply(this,args)
   }
  },require('./steel-bank.json').map(z=>({root:z.root,cents:z.cents,size:Buffer.from(z.pcm,'base64').length/2})))
  await page.goto(url+'1')
  await page.waitForSelector('.gxChosen')
  const rows=await inspect(page,1440)
  assert(rows.every(r=>!r.home[2].includes('保持原位，右手再拨')))
  assert(rows[1].home[2].includes('小指5弦3品'))
  assert(rows[1].line[1].includes('小指1弦5品'))
  assert(rows[5].line[1].includes('抬小指'))
  assert(rows[133].home[1].includes('抬小指'))
  if(process.argv.includes('--table'))table(rows)
  for(const width of [820,390])await inspect(page,width)
  await playback(page)
  const touch=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  touch.on('pageerror',e=>errors.push(e.message))
  await touch.goto(url+'151')
  await touch.tap('[data-gx=home]')
  assert.match(await touch.innerText('.gxText small'),/省去跳把/)
  await touch.tap('.gxTab.lvHit')
  assert.equal(await touch.inputValue('.gx select'),'150')
  await touch.tap('[data-gx=next]')
  assert.equal(await touch.inputValue('.gx select'),'151')
  assert.deepEqual(errors,[])
  console.log('Outside OK · 153 notes / 97 groups · home & line · 1440 / 820 / 390 · pitch, loop and touch')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
