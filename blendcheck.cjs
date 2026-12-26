const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 p.setDefaultTimeout(10000)
 await p.addInitScript(()=>{
   const play=HTMLMediaElement.prototype.play
   window.audios=new Set()
   HTMLMediaElement.prototype.play=function(){audios.add(this);return play.call(this)}
 })
 p.on('pageerror',e=>console.log(e.message.slice(0,100)))
 await p.goto('http://127.0.0.1:48631/')
 for(const song of ['love','lilac']){
  await p.click('#'+song)
  await p.click('[data-hand="0"]')
  await p.selectOption('#isolation','-clean')
  await p.click('#play')
  await p.waitForFunction(()=>document.querySelector('#level').value>0)
  const bar=p.locator('#balanceHands')
  await bar.focus()
  await bar.press('Home')
  for(let i=0;i<2;i++)await bar.press('PageUp')
  await p.selectOption('#speed','0.5')
  await p.waitForFunction(()=>[...audios].filter(a=>!a.paused&&a.readyState>=3).length===2)
  await p.waitForTimeout(500)
  const state=await p.evaluate(()=>[...audios].filter(a=>!a.paused).map(a=>[a.volume,a.currentTime,a.playbackRate,Object.keys(window.localHands||{}).find(k=>window.localHands[k]===a.src)||a.src.slice(-42)]))
  console.log(song,state)
  assert.deepEqual(state.map(a=>a[0]).sort(),[.2,.8])
  assert(state.every(a=>a[2]===.5&&a[3].includes('-clean')))
  assert(Math.abs(state[0][1]-state[1][1])<.08)
  await bar.press('End')
  assert.equal(await p.innerText('#mixR'),'右手 100%')
  await p.click('#play')
  assert(await p.evaluate(()=>[...audios].every(a=>a.paused)))
 }
 }finally{await b.close()}
})()
