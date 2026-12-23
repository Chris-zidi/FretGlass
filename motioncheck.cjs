const fs=require('fs'),{chromium}=require('playwright-core')
const patch=fs.readFileSync('build.cjs','utf8').split('const {Midi}')[0].replace("outfile:'player.js'","outfile:'.local-work/motion-test.js'")
const probe=`if(piano&&readyHands)window.layers=[moving.children.length,actors.filter(a=>a.obj.visible).length]
if((playing||window.observePause)&&piano&&readyHands){
 const active=frames[index].ns.filter(n=>n.t<=t&&t<n.up&&n.finger)
 let max=0
 for(const n of active){
  let tip=actors[n.h+1].chains[n.finger-1].at(-1).b.getWorldPosition(v())
  max=Math.max(max,tip.distanceTo(keyTarget(n,n.finger-1)))
 }
 if(!playing)window.pauseRows.push([t,max,...actors.slice(1).map(a=>a.wrist.getWorldPosition(v()).z)])
 else window.rows.push([performance.now(),t,index,active.length,max,cam.position.x,cam.position.z,wristHeight(0),wristHeight(1)])
}`
const proxy={...fs,readFileSync:(n,...a)=>n==='score.js'?fs.readFileSync(n,'utf8').replace('r.render(world,cam)',probe+';r.render(world,cam)'):fs.readFileSync(n,...a)}
new Function('require',patch)(n=>n==='fs'?proxy:require(n))
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
p.on('pageerror',e=>console.log(e.message))
await p.addInitScript(()=>window.rows=[])
await p.route('**/player.js',r=>r.fulfill({path:'.local-work/motion-test.js',contentType:'text/javascript'}))
await p.goto(process.env.FRET_URL||require('url').pathToFileURL(process.cwd()+'/index.html').href)
const seek=t=>p.locator('#seek').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},t)
if(process.env.C_MAJOR)await p.click('#cKey')
await seek(14.8);await p.click('#show');await p.waitForTimeout(6200)
const rows=await p.evaluate(()=>rows)
for(const h of [7,8]){
 const z=rows.map(row=>row[h]),range=Math.max(...z)-Math.min(...z)
 console.log('wrist travel',range)
 if(!(range>.1)||rows.some(row=>row[4]>.001))throw Error('wrist or fingertip alignment')
}
const diff=rows.slice(1).map((a,i)=>a[0]-rows[i][0]).sort((a,b)=>a-b)
console.log('frames',rows.length,'fps',1000*diff.length/(rows.at(-1)[0]-rows[0][0]),'p95',diff[Math.floor(diff.length*.95)],'maxTipError',Math.max(...rows.map(r=>r[4])),'simultaneous',Math.max(...rows.map(r=>r[3])),'cameraZ',[...new Set(rows.map(r=>r[6]))])
await p.keyboard.press('Space');await seek(17.065);await p.waitForTimeout(200);await p.screenshot({path:'piano.png'})
await p.evaluate(()=>{window.pauseRows=[];window.observePause=true})
await p.waitForTimeout(3200)
const paused=await p.evaluate(()=>window.pauseRows)
const extent=i=>Math.max(...paused.map(r=>r[i]))-Math.min(...paused.map(r=>r[i]))
console.log('paused wrist range',extent(2),extent(3),'clock drift',extent(0))
if(paused.length<10||extent(0)!==0||paused.some(r=>r[1]>.001)||Math.min(extent(2),extent(3))<.08)throw Error('pause motion')
console.log(await p.innerText('#notes'))
for(const [at,count] of [[19.328,2],[19.58,1],[19.60,2],[19.328,2]]){
 await seek(at)
 const visible=await p.locator('.touches circle').count()
 console.log(at,visible,await p.innerText('#notes'))
 const layers=await p.evaluate(()=>window.layers)
 if(String(layers)!=='0,2')throw Error('ghost layers '+layers)
 if(visible!==count)throw Error('release mismatch '+at)
}
}finally{await b.close()}})()
