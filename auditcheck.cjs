const {chromium}=require('playwright-core'),assert=require('node:assert')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage({viewport:{width:1440,height:960}})
 p.setDefaultTimeout(5000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:48631/?song=lilac')
 await p.waitForSelector('#barAudit')
 const rows=require('./.local-work/lilac/analysis.json').rows
 assert.equal(rows.length,55)
 const bars=await p.evaluate(rows=>rows.map(({at})=>{
  const seek=document.querySelector('#seek')
  seek.value=at+.005;seek.oninput()
  return Number(document.querySelector('#barAudit').textContent.match(/[0-9]+/)[0])
 }),rows)
 assert.deepEqual(bars,rows.map((_,i)=>i+1))
 await p.selectOption('#lilacPart',{index:3})
 await p.click('#stringsDemo')
 await p.waitForTimeout(550)
 console.log(await p.textContent('#rangeText'),await p.inputValue('#layer'),await p.textContent('#barAudit'))
 assert.equal(await p.inputValue('#layer'),'other')
 assert.equal(await p.inputValue('#barTo'),'41')
 await p.click('#red')
 for(const width of [1440,810]){
  await p.setViewportSize({width,height:960})
  const test=await p.evaluate(()=>{
   const seek=document.querySelector('#seek')
   const points=[],lights=[]
   const count=Number(document.querySelector('#boardCounter').textContent.split('/').at(-1))
   for(let i=0;i<count;i++){
    if(i)document.querySelector('#next').click()
    const r=[...document.querySelectorAll('#neck text')].find(n=>n.textContent==='18').getBoundingClientRect()
    const pcs=[...document.querySelectorAll('#diagram circle')].map(el=>([0,64,59,55,50,45,40][el.dataset.string]+Number(el.dataset.position))%12)
    const chord=document.querySelector('#voicing').textContent
    const root={'E♭':3,'A♭':8,'Cm':0,'D♭':1,'F':5}[chord]
    if(pcs.length!==3||![0,chord==='Cm'?3:4,7].every(d=>pcs.includes((root+d)%12)))throw Error('Invalid grip '+chord)
    if(!document.querySelector('#interval').textContent||!document.querySelector('#shiftCue').textContent)throw Error('Missing guide')
    points.push([r.x,r.y].join())
    lights.push(document.querySelector('#neck [data-fret]')?.dataset.fret)
   }
   return [new Set(points).size,new Set(lights).size,[...new Set(points)]]
  })
  console.log(width,test)
  assert.equal(test[0],1);assert(test[1]>5)
  await p.click('#red')
 }
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()


