// Verify the same public entry and the rendered model including silent gaps.
// Require the five local comparison sets built by chopin_frames.py --preview.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:820,height:1180}})
  p.setDefaultTimeout(7500)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await p.goto(site+'?song=chopin&edition=trill')
  await p.reload()
  await p.waitForFunction(()=>window.__fretClassical?.()?.handsReady)
  const seek=t=>p.locator('#seek').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},t)
  const state=()=>p.evaluate(()=>__fretClassical())
  const visibleImage=()=>p.waitForFunction(()=>{
   const canvas=document.querySelector('#realHands')
   return !document.querySelector('#frameStudy').hidden&&document.querySelector('#frameProgress').hidden&&
    canvas.getContext('2d').getImageData(0,0,336,184).data.some((v,i)=>i%4===0&&v>100)
  })
  await p.click('#frameToggle')
  let attacks=0
  const clips=[require('./chopin-var.json'),...require('./chopin-lessons.json')].filter(d=>d.camera)
  assert.equal(clips.length,5)
  for(const data of clips){
   const c=data.camera
   await p.selectOption('#chopinEdition',c.id)
   const notes=data.notes.filter(n=>n.bar===c.bar)
   await seek(notes[0].t)
   await visibleImage()
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.equal(await p.textContent('#pedalSource'),'录音推测')
   const bad=await p.evaluate(async({notes,pedals})=>{
    const errors=[],el=document.getElementById('seek')
    function go(t){el.value=t;el.dispatchEvent(new Event('input'))}
    for(const t of new Set(notes.map(n=>n.t))){
     go(t)
     await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
     const s=__fretClassical()
     for(const n of notes.filter(n=>n.t===t)){
      const hit=s.contacts.find(([m,h])=>m===n.m&&h===n.h)
      if(!hit||hit[4]<.99||hit[5]>.09||n.demoFinger&&n.demoFinger!==hit[2])errors.push([t,n.m,hit])
      if(n.roll&&Math.sign(s.roll)!==n.roll)errors.push(['rotation',t])
     }
    }
    for(const boundary of pedals.flat())for(const t of [boundary-.004,boundary+.004]){
     if(t>=__fretClassical().end)continue
     go(t)
     if(document.getElementById('pedalPanel').classList.contains('pressed')!==pedals.some(([a,b])=>a<=t&&t<b))
      errors.push(['pedal',t])
    }
    return errors
   },{notes,pedals:data.pedals})
   assert.deepEqual(bad,[],c.id+' '+JSON.stringify(bad.slice(0,3)))
   attacks+=notes.length
   if(c.bar===7){
    const right=notes.filter(n=>n.h===1)
    const [a,d]=right.slice(18,20)
    assert.equal(a.m,79);assert.equal(d.m,79)
    await seek(d.t-.095)
    assert(!(await state()).contacts.some(([m])=>m===79))
    await seek(d.t)
    assert((await state()).contacts.some(([m,h,f])=>m===79&&h===1&&f===4))
   }
   // Round-trip the source-frame clock on both sides of sheet boundaries.
   for(let t=0;t<c.count;t+=120){
    const k=c.anchors.find(([at,idx])=>idx>=t&&idx<t+120)
    if(!k)continue
    await seek(k[0]);await visibleImage()
    const stamp=await p.textContent('#frameStamp')
    await p.click('#frameNext')
    assert.notEqual(await p.textContent('#frameStamp'),stamp)
    await p.click('#framePrev')
    assert.equal(await p.textContent('#frameStamp'),stamp)
    assert(!(await state()).playing)
   }
  }
  assert.equal(attacks,159)
  await seek(8.65)
  assert.equal(await p.textContent('#pedalTimer'),'片尾')
  await p.locator('#speed').evaluate(el=>{el.value=.5;el.dispatchEvent(new Event('input'))})
  await seek(8.18);await p.click('#play')
  await p.waitForSelector('#pedalPanel.pressed')
  await p.click('#framePrev')
  assert(!(await state()).playing)
  await p.click('#cKey')
  assert(await p.isHidden('#frameStudy'))
  assert(await p.isDisabled('#frameToggle'))
  await p.click('#homeKey')
  await visibleImage()
  await p.click('#frameClose')
  assert(await p.isVisible('#musicTools #pedalPanel'))
  await p.selectOption('#chopinEdition','score')
  assert(await p.isHidden('#frameToggle'))
  assert.deepEqual(errors,[])
  console.log('Gesture OK · 159 contacts, 5 excerpts, releases, pedal transitions, frame stepping, 0.5x and C')
 }finally{await b.close()}
})()
