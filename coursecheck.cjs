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
 await p.click('#red');await p.click('#playerView')
 const box=await p.locator('#scene').boundingBox()
 await p.mouse.move(box.x+400,box.y+10);await p.mouse.down()
 await p.mouse.move(box.x+400,box.y+420,{steps:12});await p.mouse.up()
 await p.click('#resetView');await p.click('#runLoop')
 await p.selectOption('#speed','0.25');for(let i=0;i<5;i++){await p.waitForTimeout(350);console.log(await p.evaluate(()=>[media.currentTime,media.readyState,media.paused,media.playbackRate,document.querySelector('#seek').value]))}
 const t=+await p.inputValue('#seek')
 console.log('slow',t,errors)
 assert(t>11.5&&t<12.25)
 await p.click('#play');await p.click('#next')
 assert(+await p.inputValue('#seek')>t)
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
