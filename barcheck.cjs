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
 const scan=()=>p.evaluate(starts=>{
  const seek=document.querySelector('#seek'),report=[]
  for(const n of starts){
   seek.value=n.t;seek.dispatchEvent(new Event('input'))
   const buttons=[...document.querySelectorAll('#bars button')]
   const onset=new Map()
   for(const g of document.querySelectorAll('.movableDegree[data-hand="1"]')){
    const text=g.querySelector('text'), x=text.getAttribute('x'), y=+text.getAttribute('y')
    const lower=onset.get(x)
    if(lower&&(+g.dataset.midi<lower.pitch||y>=lower.y))throw Error('right-hand chord order '+n.bar)
    onset.set(x,{pitch:+g.dataset.midi,y})
   }
   const active=document.querySelector('#bars .now')
   const lines=[...document.querySelectorAll('#staff path')].filter(path=>path.getAttribute('d').match(/^M[^ ]+ 150L[^ ]+ 277$/)).slice(1)
   if(lines.length!==buttons.length+1||Number(active.dataset.bar)!==n.bar)throw Error('bar '+n.bar)
   buttons.forEach((button,i)=>{
    const r=button.getBoundingClientRect()
    if(Math.abs(r.width-buttons[0].getBoundingClientRect().width)>.05||Math.abs(lines[i].getBoundingClientRect().left-r.left)>1||Math.abs(lines[i+1].getBoundingClientRect().left-r.right)>1)throw Error('staff alignment '+n.bar)
   })
   const local=document.querySelector('#moodLocal').getBoundingClientRect()
   if(Math.abs(local.left-buttons[0].getBoundingClientRect().left)>1||Math.abs(local.right-buttons.at(-1).getBoundingClientRect().right)>1)throw Error('curve alignment '+n.bar)
   const expectedRank={12:'降6级',15:'4级',16:'5级',18:'1级'}
   if(expectedRank[n.bar]&&active.querySelector('.numericDegree').textContent!==expectedRank[n.bar])throw Error('degree '+n.bar)
   if(!document.querySelector('#moodNow').textContent.startsWith('第 '+n.bar+' /'))throw Error('curve index '+n.bar)
   const cue=active.querySelector('.listenCue')
   if(!cue?.textContent||cue.scrollWidth>cue.clientWidth+1||active.scrollHeight>active.clientHeight+1)throw Error('cue layout '+n.bar)
   const expected={15:'出去',16:'想回家',17:'悬着',18:'回家'}
   if(expected[n.bar]&&cue.querySelector('b').textContent!==expected[n.bar])throw Error('cue '+n.bar+cue.textContent)
   report.push([n.bar,active.querySelector('strong').textContent,active.title.includes('BTC'),cue.textContent])
  }
  return report
 },starts)
 // The added label rows grew the viewBox from 316 to 406. Preserve physical staff spacing.
 const lineGap=await p.locator('#staff svg').evaluate(svg=>10*svg.getScreenCTM().d)
 assert(Math.abs(lineGap-10*355/316)<.05,'staff spacing '+lineGap)
 const report=await scan()
 assert.equal(report.length,119)
 console.log('listening',report.slice(14,18),'high',report.filter(r=>r[3].includes('高涨')).length)
 console.log('bars',report.length,'BTC-supported',report.filter(r=>r[2]).length,'uncertain',report.filter(r=>['片段','待定'].includes(r[1])))
 console.log(report.filter(r=>[8,10,15,34,46,48,53,77,88,92,104,109].includes(r[0])))
 await p.setViewportSize({width:640,height:850});await scan()
 await p.setViewportSize({width:1440,height:960})
 await p.fill('#speed','0.25')
 for(const [h,want] of [[0,[58]],[1,[70,74]]]){
  await p.click('[data-hand="'+h+'"]')
  await p.evaluate(()=>{const e=document.querySelector('#seek');e.value=2.682;e.dispatchEvent(new Event('input'));sounding.length=0})
  await p.click('#play');await p.waitForTimeout(240)
  const got=await p.evaluate(()=>sounding)
  console.log('hand',h,got)
  assert.deepEqual(got,[])
  assert.match(await p.innerText('#handSource'),/原录音分离/)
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
