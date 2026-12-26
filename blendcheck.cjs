const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1440,height:990}})
 p.setDefaultTimeout(9000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,100)))
 await p.addInitScript(()=>{
  window.filters=[];window.words=[]
  const filter=AudioContext.prototype.createBiquadFilter
  AudioContext.prototype.createBiquadFilter=function(){let f=filter.call(this);filters.push(f);return f}
  speechSynthesis.speak=u=>words.push(u.text)
 })
 await p.goto('http://127.0.0.1:48631/')
 await p.click('#love')
 await p.click('[data-hand="0"]')
 const seek=at=>p.evaluate(at=>{let s=document.querySelector('#seek');s.value=at;s.oninput()},at)
 await seek(3)
 assert(!await p.locator('#pedalPanel').evaluate(n=>n.classList.contains('pressed')))
 await p.click('#pedalVoice')
 await seek(4)
 await p.locator('#musicTools').screenshot({path:'.local-work/auto-stems.png'})
 assert(await p.locator('#pedalPanel').evaluate(n=>n.classList.contains('pressed')))
 await p.click('#play')
 await p.waitForFunction(()=>document.querySelector('#level').value>0)
 assert.equal(await p.locator('#eqHigh,#eqLow,#eqToggle').count(),0)
 await p.click('[data-hand="1"]')
 await p.waitForFunction(()=>document.querySelector('#handSource').textContent.includes('右手')&&document.querySelector('#level').value>0)
 assert.equal(await p.evaluate(()=>filters.length),0)
 await p.click('#red')
 console.log(await p.innerText('#motifs'))
 await p.getByRole('button',{name:/下行模进/}).first().click()
 assert.equal(await p.inputValue('#speed'),'0.5')
 await p.waitForTimeout(1700)
 const t=+await p.inputValue('#seek')
 console.log('loop',t,errors)
 assert(t>=13.13&&t<13.9)
 await p.click('#normalRate')
 assert.equal(await p.inputValue('#speed'),'1')
 await p.locator('#neckKey').screenshot({path:'.local-work/keyguide.png'})
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
