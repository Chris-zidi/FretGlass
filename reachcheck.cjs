const fs=require('fs'),{chromium}=require('playwright-core')
const patch=fs.readFileSync('build.cjs','utf8').split('const {Midi}')[0].replace("outfile:'player.js'","outfile:'.local-work/reach-test.js'")
const probe=`
window.pianoSignature=()=>frames.flatMap(f=>f.hit.map(n=>[f.bar,n.t,n.m,n.h,n.finger,+n.up.toFixed(5)]))
window.testRig=()=>{
 const fmt=p=>p.toArray().map(x=>+x.toFixed(2))
 console.log('geometry',JSON.stringify(actors[1].chains.map(chain=>chain.map(j=>fmt(j.pos.clone().sub(actors[1].origin))))))
 let worst=0,miss=0,tooLong=0,near=0,cross=0,min=Infinity,maxStep=0,when={},last=[]
 for(let s=frames[0].at;s<end;s+=ensemble?.02:.05){
  t=s;index=Math.max(0,frames.findLastIndex(f=>f.at<=s));pianoMotion()
  const pts=[]
  for(let h=0;h<2;h++){
   const actor=actors[h+1],w=actor.wrist.getWorldPosition(v())
   if(last[h]&&w.distanceTo(last[h])>maxStep){maxStep=w.distanceTo(last[h]);when.step=s}
   last[h]=w
   actor.chains.forEach((chain,i)=>{
    let bones=chain.map(j=>j.b.getWorldPosition(v()))
    for(let j=2;j<chain.length;j++){
     const length=bones[j].distanceTo(bones[j-1])/chain[j].pos.distanceTo(chain[j-1].pos)
     if(length>worst){worst=length;when.stretch=[s,h,i,j]}
     if(length>1.12)tooLong++
    }
    const n=frames[index].ns.find(n=>n.h===h&&n.finger===i+1&&s<n.up)
    if(n){
      const error=keyTarget(n,i).distanceTo(bones.at(-1))
      if(error>miss)when.miss=[s,h,i,frames[index].ns.filter(q=>q.h===h&&q.up>s).map(q=>q.m+'#'+q.finger).join(',')]
      miss=Math.max(miss,error)
     }
    for(const other of pts){
     let dist=other.at(-1).distanceTo(bones.at(-1))
     if(dist<min){min=dist;when.closest=[s,h,i,pts.indexOf(other)]}
     if(dist<.58){near++;if(near<9)console.log('geometry near',s,h,i,pts.indexOf(other),fmt(bones.at(-1)),fmt(other.at(-1)))}
     if(other.slice(2).some(p=>bones.slice(2).some(q=>p.distanceTo(q)<.52))){cross++;if(cross<5)console.log("geometry cross",s,h,i,pts.indexOf(other),JSON.stringify([bones.slice(1).map(fmt),other.slice(1).map(fmt)]))}
    }
    pts.push(bones)
   })
  }
 }
 return {worst,miss,tooLong,near,cross,min,maxStep,when}
}
`
const proxy={...fs,readFileSync:(n,...a)=>n==='score.js'?fs.readFileSync(n,'utf8')+probe:fs.readFileSync(n,...a)}
new Function('require',patch)(n=>n==='fs'?proxy:require(n))
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 p.on('console',m=>{if(m.text().startsWith('geometry'))console.log(m.text())})
 await p.route('**/player.js',r=>r.fulfill({path:'.local-work/reach-test.js',contentType:'text/javascript'}))
 await p.goto('http://127.0.0.1:48631/')
 if(process.argv.includes('--lilac')){
  await p.route('**/analysis.json',r=>r.fulfill({path:'.local-work/lilac/analysis.json',contentType:'application/json'}))
  await p.click('#lilac')
  await p.waitForSelector('#barAudit',{timeout:4000})
 }
 await p.waitForTimeout(300)
 if(process.argv.includes('--lengths')){
  for(const length of ['95','105','110','115']){
   await p.fill('#fingerLength',length)
   const {near,cross,miss,worst}=await p.evaluate(()=>testRig())
   console.log('LENGTH',length,near,cross,miss,worst)
   if(near||cross||miss>.001||worst>1.06501)process.exitCode=1
  }
  return
 }
 const result=await p.evaluate(()=>testRig())
 console.log(result)
 if(process.argv.includes('--golden')){
  const crypto=require('node:crypto'),assert=require('node:assert/strict')
  const signature=await p.evaluate(()=>pianoSignature())
  assert.equal(signature.length,1218)
  const digest=crypto.createHash('sha256').update(JSON.stringify(signature)).digest('hex')
  console.log('fingerprint',digest)
  assert.equal(digest,require('./small-baseline.json').fingerprint)
  assert(result.worst<=1.06501&&result.miss<.001&&!result.near&&!result.cross)
  const saved=await b.newPage()
  await saved.route('**/*',route=>{
   const file=new URL(route.request().url()).pathname.slice(1)||'index.html'
   if(!Object.hasOwn(require('./small-baseline.json').files,file))return route.abort()
   return route.fulfill({path:'.local-work/baselines/small-v1/'+file})
  })
  await saved.goto('http://127.0.0.1:48631/')
  await saved.click('#love',{timeout:5000})
  await saved.click('#play')
  await saved.waitForFunction(()=>+document.querySelector('#seek').value>3&&document.querySelector('#level').value>0,null,{timeout:6500})
  console.log('Snapshot playback OK')
 }
 }finally{await b.close()}
})()
