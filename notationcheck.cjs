const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1440,height:940}})
 p.setDefaultTimeout(7500)
 await p.goto('http://127.0.0.1:48631/')
 await p.click('#love')
 await p.evaluate(()=>{let e=document.querySelector('#seek');e.value=19.05;e.oninput()})
 await p.waitForTimeout(250)
 await p.locator('#paper').screenshot({path:'.local-work/degree7.png'})
 await p.locator('#musicTools').screenshot({path:'.local-work/tempoTop.png'})
 const chord=await p.evaluate(()=>[...document.querySelectorAll('.movableDegree[data-hand="1"] text')].slice(-3,-1).map(el=>[el.textContent,el.getAttribute('x'),+el.getAttribute('y')]))
 assert.deepEqual(chord.map(c=>c[0]),['♭7','1'])
 assert(chord[0][1]===chord[1][1]&&chord[0][2]>chord[1][2])
 for(const [m,pitch] of [[66,'G♭'],[68,'A♭']]){
  const read=await p.evaluate(m=>[...document.querySelectorAll('#staff .fixedPitch')].filter(n=>+n.dataset.midi===m).map(n=>[n.querySelector('text').textContent,n.querySelector('title').textContent]),m)
  console.log(read)
  assert(read.length&&read.every(r=>r[0]===pitch&&r[1]===pitch+'4'))
  assert((await p.locator('.movableDegree[data-midi="'+m+'"] text').allTextContents()).every(x=>x==='♭6'))
  if(m===66)await p.click('#cKey')
 }
 await p.click('#homeKey')
 await p.evaluate(()=>{const seek=document.querySelector('#seek');seek.value=22.45;seek.oninput()})
 const octave=await p.evaluate(()=>[...document.querySelectorAll('.movableDegree[data-hand="0"]')].map(g=>{
  const text=g.querySelector('text')
  return {midi:+g.dataset.midi,x:+text.getAttribute('x'),y:+text.getAttribute('y'),degree:text.textContent,dots:g.querySelectorAll('circle').length}
 }))
 const hi=octave.find(n=>n.midi===63)
 const lo=octave.find(n=>n.midi===51&&n.x===hi?.x)
 assert(lo&&hi&&hi.y<lo.y,'left octave in bar 9 must share an x coordinate, with the higher pitch above')
 assert.equal(lo.degree,hi.degree)
 assert.equal(lo.dots,hi.dots+1)
 for(const id of ['love','red','lilac']){
  await p.click('#'+id)
  await p.waitForSelector('.tempo #speed')
  await p.fill('#speed','0.65')
  assert.equal(await p.innerText('#normalRate'),'0.65×')
  await p.click('#normalRate')
  assert.equal(await p.inputValue('#speed'),'1')
 }
 }finally{await b.close()}
})()
