const {chromium}=require('playwright-core'),assert=require('node:assert')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1440,height:960}})
 p.setDefaultTimeout(4000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{const A=Audio;window.Audio=function(src){return window.media=new A(src)}})
 await p.goto('http://127.0.0.1:48631/')
 await p.click('#firstLove')
 for(let i=0;i<4;i++){
  await p.selectOption('#sectionPick',{index:i})
  for(let j=0;j<4;j++)await p.selectOption('#pattern',{index:j})
  console.log(await p.textContent('#pulse'),await p.locator('#barFrom option').count())
 }
 await p.click('#play');await p.waitForTimeout(780)
 assert(+await p.inputValue('#seek')>.1)
 await p.click('#play')
 await p.locator('#scene').screenshot({path:'.local-work/first-pose.png'})
 await p.click('#red')
 const neck=p.locator('#neck svg')
 await neck.waitFor({state:'visible'})
 for(const sel of ['#scene canvas','#playerView','#resetView'])assert.equal(await p.locator(sel).isVisible(),false,'吉他仍显示旧舞台 '+sel)
 await neck.scrollIntoViewIfNeeded()
 const frets=()=>neck.evaluate(svg=>[...svg.querySelectorAll('text')]
  .filter(t=>/^\d+$/.test(t.textContent.trim()))
  .map(t=>[t.textContent.trim(),Math.round(t.getBoundingClientRect().x*10)]))
 const before=await frets()
 assert(before.length>=6,'Red Swan 指板未显示品号')
 const box=await neck.boundingBox(),y=box.y+box.height/2
 await p.mouse.move(box.x+box.width*.25,y);await p.mouse.down()
 await p.mouse.move(box.x+box.width*.75,y,{steps:12});await p.mouse.up()
 assert.deepEqual(await frets(),before,'Red Swan 指板拖动后品号横坐标发生漂移')
 await p.click('#runLoop')
 await p.fill('#speed','0.25');for(let i=0;i<5;i++){await p.waitForTimeout(350);console.log(await p.evaluate(()=>[media.currentTime,media.readyState,media.paused,media.playbackRate,document.querySelector('#seek').value]))}
 const t=+await p.inputValue('#seek')
 console.log('slow',t,errors)
 assert(t>11.5&&t<12.25)
 await p.click('#play');await p.click('#next')
 assert(+await p.inputValue('#seek')>t)
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
