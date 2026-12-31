const fs=require('fs'),{chromium}=require('playwright-core'),assert=require('node:assert/strict')
const patch=fs.readFileSync('build.cjs','utf8').split('const {Midi}')[0].replace("outfile:'player.js'","outfile:'.local-work/color-test.js'")
const probe=`
window.checkCamera=()=>{
 const last=t
 const centers=new Set()
 const matrix=()=>[...cam.position.toArray(),...orbit.target.toArray(),...cam.quaternion.toArray()].map(x=>x.toFixed(7)).join(',')
 const initial=matrix()
 for(let j=0;j<frames.length;j+=5){
  index=j;t=frames[j].at;pianoMotion()
  centers.add(actors[1].wrist.getWorldPosition(v()).x.toFixed(1))
  if(initial!==matrix())throw Error('camera drift at '+t)
 }
 jump(last)
 return {center:orbit.target.x,positions:centers.size}
}
window.checkKeyColors=()=>{
 const f=frames.find(q=>q.hit.some(n=>n.h===0)&&q.hit.some(n=>n.h===1))
 t=f.at+.04;index=frames.indexOf(f);pianoMotion()
 return f.hit.map(n=>[n.h,!keys[n.m].material.color.equals(keys[n.m].userData.rest),keys[n.m].rotation.x])
}
`
const proxy={...fs,readFileSync:(n,...a)=>n==='score.js'?fs.readFileSync(n,'utf8')+probe:fs.readFileSync(n,...a)}
new Function('require',patch)(n=>n==='fs'?proxy:require(n))
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 p.setDefaultTimeout(8000)
 const url='http://127.0.0.1:48631/'
 await p.goto(url)
 await p.click('#love')
 // The score's movable-do SVG also has data-hand. Only click transport buttons.
 const listen=side=>p.locator('#listenHands button[data-hand="'+side+'"]').click()
 await listen('0')
 await p.click('#play')
 await p.click('#keyColorToggle')
 await p.waitForFunction(()=>document.querySelector('#level').value>0)
 await p.reload()
 await p.click('#love')
 assert.equal(await p.getAttribute('#keyColorToggle','aria-pressed'),'true')
 await p.click('#keyColorToggle')
 await p.route('**/player.js',r=>r.fulfill({path:'.local-work/color-test.js',contentType:'text/javascript'}))
 await p.reload()
 await p.click('#love')
 await p.waitForFunction(()=>typeof checkKeyColors==='function')
 for(const side of ['0','1','both']){
  await listen(side)
  const on=await p.evaluate(()=>checkKeyColors())
  await p.click('#keyColorToggle')
  const off=await p.evaluate(()=>checkKeyColors())
  console.log(side,on,off)
  assert(on.every(([h,c,d])=>c===(side==='both'||h===+side)&&d>0))
  assert(off.every(([,c,d],i)=>!c&&d===on[i][2]))
  await p.click('#keyColorToggle')
 }
 for(const song of ['love','lilac']){
  await p.click('#'+song)
  if(song==='lilac')await p.waitForSelector('#bandHint')
  const centers=[]
  for(const id of ['left','right','both']){
   await p.click('#'+id)
   const result=await p.evaluate(()=>checkCamera())
   console.log(song,id,result)
   assert(result.positions>5)
   centers.push(result.center)
  }
  assert(centers[0]<centers[1])
 }
 }finally{await b.close()}
})()
