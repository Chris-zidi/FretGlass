const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const notes=require('./small.json')
const starts=notes.filter((n,i)=>!i||notes[i-1].bar!==n.bar)
starts.splice(16,0,{bar:17,t:42.54})
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1440,height:960}})
 await p.addInitScript(()=>{
  const start=OscillatorNode.prototype.start
  window.sounding=[]
  OscillatorNode.prototype.start=function(...args){
   window.sounding.push(Math.round(69+12*Math.log2(this.frequency.value/440)))
   return start.apply(this,args)
  }
 })
 await p.goto('http://127.0.0.1:48631/')
 const scan=()=>p.evaluate(starts=>{
  const seek=document.querySelector('#seek'),report=[]
  for(const n of starts){
   seek.value=n.t;seek.dispatchEvent(new Event('input'))
   const buttons=[...document.querySelectorAll('#bars button')]
   const active=document.querySelector('#bars .now')
   const lines=[...document.querySelectorAll('#staff path')].filter(path=>path.getAttribute('d').match(/^M[^ ]+ 150L[^ ]+ 277$/)).slice(1)
   if(lines.length!==buttons.length+1||Number(active.dataset.bar)!==n.bar)throw Error('bar '+n.bar)
   buttons.forEach((button,i)=>{
    const r=button.getBoundingClientRect()
    if(Math.abs(r.width-buttons[0].getBoundingClientRect().width)>.05||Math.abs(lines[i].getBoundingClientRect().left-r.left)>1||Math.abs(lines[i+1].getBoundingClientRect().left-r.right)>1)throw Error('staff alignment '+n.bar)
   })
   const cue=active.querySelector('.listenCue')
   if(!cue?.textContent||cue.scrollWidth>cue.clientWidth+1||active.scrollHeight>active.clientHeight+1)throw Error('cue layout '+n.bar)
   const expected={15:'出去',16:'想回家',17:'悬着',18:'回家'}
   if(expected[n.bar]&&cue.querySelector('b').textContent!==expected[n.bar])throw Error('cue '+n.bar+cue.textContent)
   report.push([n.bar,active.querySelector('strong').textContent,active.title.includes('BTC'),cue.textContent])
  }
  return report
 },starts)
 assert.equal(await p.locator('#paper').evaluate(e=>e.clientHeight),355)
 const report=await scan()
 assert.equal(report.length,119)
 console.log('listening',report.slice(14,18),'high',report.filter(r=>r[3].includes('高涨')).length)
 console.log('bars',report.length,'BTC-supported',report.filter(r=>r[2]).length,'uncertain',report.filter(r=>['片段','待定'].includes(r[1])))
 console.log(report.filter(r=>[8,10,15,34,46,48,53,77,88,92,104,109].includes(r[0])))
 await p.setViewportSize({width:640,height:850});await scan()
 await p.setViewportSize({width:1440,height:960})
 await p.selectOption('#speed','0.25')
 for(const [h,want] of [[0,[58]],[1,[70,74]]]){
  await p.click('[data-hand="'+h+'"]')
  await p.evaluate(()=>{const e=document.querySelector('#seek');e.value=2.682;e.dispatchEvent(new Event('input'));sounding.length=0})
  await p.click('#play');await p.waitForTimeout(240)
  const got=await p.evaluate(()=>sounding)
  console.log('hand',h,got)
  assert.deepEqual(got,want)
  assert.equal(await p.locator('.touches circle').count(),3)
  assert(await p.evaluate(()=>document.querySelector('#level').value>0))
  await p.click('#play')
 }
 await p.click('[data-hand=both]');assert.equal(await p.inputValue('#mix'),'原声')
 await p.click('#play');await p.waitForTimeout(450)
 await p.click('[data-hand="0"]');await p.click('[data-hand="1"]');await p.click('[data-hand=both]')
 await p.waitForTimeout(400)
 assert(await p.evaluate(()=>document.querySelector('#level').value>0))
 await p.click('#play');await p.screenshot({path:'.local-work/bars.png',fullPage:true})
 }finally{await b.close()}
})()
