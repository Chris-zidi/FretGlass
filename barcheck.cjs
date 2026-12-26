const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const notes=require('./small.json')
const starts=notes.filter((n,i)=>!i||notes[i-1].bar!==n.bar)
starts.splice(16,0,{bar:17,t:42.54})
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const zones=require("./piano-bank.json")
 const p=await b.newPage({viewport:{width:1440,height:960}})
 await p.addInitScript(zones=>{
  const start=AudioBufferSourceNode.prototype.start
  window.sounding=[]
  AudioBufferSourceNode.prototype.start=function(...args){
   const z=zones.find(z=>z.rate===this.buffer.sampleRate&&z.start===Math.round(this.loopStart*z.rate))
   window.sounding.push(Math.round(z.root-z.cents/100+12*Math.log2(this.playbackRate.value)))
   return start.apply(this,args)
  }
 },zones)
 await p.goto('http://127.0.0.1:48631/')
 const scan=()=>p.evaluate(({starts,notes})=>{
  const seek=document.querySelector('#seek'),report=[]
  for(const n of starts){
   seek.value=n.t;seek.dispatchEvent(new Event('input'))
   const buttons=[...document.querySelectorAll('#bars button')]
   // Check both hands against the source: grouping by rendered x alone
   // would miss a chord that accidentally split across adjacent columns.
   const bars=new Set(buttons.map(button=>Number(button.dataset.bar)))
   const onsets=new Map()
   for(const note of notes){
    if(!bars.has(note.bar))continue
    if(!onsets.has(note.t))onsets.set(note.t,[[],[]])
    onsets.get(note.t)[note.h].push(note.m)
   }
   for(const hand of [0,1]){
    const labels=[...document.querySelectorAll('.movableDegree[data-hand="'+hand+'"]')]
    let offset=0
    for(const group of onsets.values()){
     const pitches=group[hand].sort((a,b)=>a-b)
     const column=labels.slice(offset,offset+pitches.length)
     let x,lowerY=Infinity
     for(const [i,g] of column.entries()){
      const text=g.querySelector('text'),cx=+text.getAttribute('x'),cy=+text.getAttribute('y')
      if(i===0)x=cx
      if(cx!==x||cy>=lowerY||+g.dataset.midi!==pitches[i])throw Error('chord order: hand '+hand+', page at bar '+n.bar)
      lowerY=cy
     }
     offset+=pitches.length
    }
    if(offset!==labels.length)throw Error('degree count: hand '+hand+', page at bar '+n.bar)
   }
   const active=document.querySelector('#bars .now')
   const lines=[...document.querySelectorAll('#staff path')].filter(path=>path.getAttribute('d').match(/^M[^ ]+ 150L[^ ]+ 277$/)).slice(1)
   if(lines.length!==buttons.length+1||Number(active.dataset.bar)!==n.bar)throw Error('bar '+n.bar)
   buttons.forEach((button,i)=>{
    const r=button.getBoundingClientRect()
    if(Math.abs(r.width-buttons[0].getBoundingClientRect().width)>.05||Math.abs(lines[i].getBoundingClientRect().left-r.left)>1||Math.abs(lines[i+1].getBoundingClientRect().left-r.right)>1)throw Error('staff alignment '+n.bar)
   })
   const expectedRank={12:'降6级',15:'4级',16:'5级',18:'1级'}
   if(expectedRank[n.bar]&&active.querySelector('.numericDegree').textContent!==expectedRank[n.bar])throw Error('degree '+n.bar)
   const cue=active.querySelector('.listenCue')
   if(!cue?.textContent||cue.scrollWidth>cue.clientWidth+1||active.scrollHeight>active.clientHeight+1)throw Error('cue layout '+n.bar)
   const expected={15:'出去',16:'想回家',17:'悬着',18:'回家'}
   if(expected[n.bar]&&cue.querySelector('b').textContent!==expected[n.bar])throw Error('cue '+n.bar+cue.textContent)
   report.push([n.bar,active.querySelector('strong').textContent,active.title.includes('BTC'),cue.textContent])
  }
  return report
 },{starts,notes})
 const report=await scan()
 assert.equal(report.length,119)
 console.log('listening',report.slice(14,18),'high',report.filter(r=>r[3].includes('高涨')).length)
 console.log('bars',report.length,'BTC-supported',report.filter(r=>r[2]).length,'uncertain',report.filter(r=>['片段','待定'].includes(r[1])))
 console.log(report.filter(r=>[8,10,15,34,46,48,53,77,88,92,104,109].includes(r[0])))
 await p.setViewportSize({width:640,height:850});await scan()
 await p.setViewportSize({width:1440,height:960})
 await p.fill('#speed','0.25')
 // A cold recording may still be loading after 240 ms. Require both playback
 // progress and a signal on the selected recording, even during a parallel run.
 for(const h of [0,1]){
  await p.click('#listenHands button[data-hand="'+h+'"]')
  await p.evaluate(()=>{const e=document.querySelector('#seek');e.value=2.682;e.dispatchEvent(new Event('input'));sounding.length=0})
  await p.click('#play')
  await p.waitForFunction(h=>document.querySelector('#listenHands [aria-pressed=true]').dataset.hand===String(h)
   && +document.querySelector('#seek').value>2.71 && document.querySelector('#level').value>0,h,{timeout:3500})
  const got=await p.evaluate(()=>sounding)
  console.log('hand',h,got)
  assert.deepEqual(got,[])
  assert.match(await p.innerText('#handSource'),/原录音分离/)
  assert.equal(await p.locator('.touches circle').count(),3)
  assert(await p.evaluate(()=>document.querySelector('#level').value>0))
  await p.click('#play')
 }
 await p.click('#listenHands button[data-hand=both]');assert.equal(await p.inputValue('#mix'),'原声')
 await p.click('#play');await p.waitForTimeout(450)
 await p.click('#listenHands button[data-hand="0"]');await p.click('#listenHands button[data-hand="1"]');await p.click('#listenHands button[data-hand=both]')
 const after=Number(await p.inputValue('#seek'))
 await p.waitForFunction(t=>+document.querySelector('#seek').value>t+.04&&document.querySelector('#level').value>0,after,{timeout:3500})
 await p.click('#play');await p.screenshot({path:'.local-work/bars.png',fullPage:true})
 }finally{await b.close()}
})()
