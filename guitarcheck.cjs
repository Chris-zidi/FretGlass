const fs=require('fs'),{chromium}=require('playwright-core')
const patch=fs.readFileSync('build.cjs','utf8').split('const {Midi}')[0].replace("outfile:'player.js'","outfile:'.local-work/reach-test.js'")
const probe=`
window.testRig=()=>{
 const matrix=()=>[...cam.position.toArray(),...cam.quaternion.toArray()].join()
 const startPose=matrix()
 const fmt=p=>p.toArray().map(x=>+x.toFixed(2))
 console.log('geometry',JSON.stringify(actors[0].chains.map(chain=>chain.map(j=>fmt(j.pos.clone().sub(actors[0].origin))))))
 let worst=0,miss=0,tooLong=0,near=0,cross=0,min=Infinity,maxStep=0,when={},last=[]
 for(let s=frames[0].at;s<end;s+=.05){
  t=s;index=Math.max(0,frames.findLastIndex(f=>f.at<=s));leftFrame()
  const pts=[]
  for(let h=0;h<1;h++){
   const actor=actors[0],w=actor.wrist.getWorldPosition(v())
   if(last[h]&&w.distanceTo(last[h])>maxStep){maxStep=w.distanceTo(last[h]);when.step=s}
   last[h]=w
   actor.chains.forEach((chain,i)=>{
    let bones=chain.map(j=>j.b.getWorldPosition(v()))
    for(let j=2;j<chain.length;j++){
     const length=bones[j].distanceTo(bones[j-1])/chain[j].pos.distanceTo(chain[j-1].pos)
     if(length>worst){worst=length;when.stretch=[s,h,i,j]}
     if(length>1.12)tooLong++
    }
    const n=frames[index].ns.find(n=>n.f>0&&n.finger===i&&s<n.e)
    if(n){
      const error=v(fx(n.f),sy(n.s)+stretch(n),.56).distanceTo(bones.at(-1))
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
 if(startPose!==matrix())throw Error("Camera moved during playback")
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
 await p.click('#red')
 await p.waitForTimeout(300)
 await p.locator('#scene').screenshot({path:'.local-work/guitar.png'})
 console.log(await p.evaluate(()=>testRig()))
 }finally{await b.close()}
})()
