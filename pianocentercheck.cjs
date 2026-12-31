// Check the rendered keyboard, not just the canvas. They can be centred independently.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const {PNG}=require('playwright-core/lib/utilsBundle')

function keyEdges(buffer){
 const {data,width,height}=PNG.sync.read(buffer)
 const row=Math.floor(height/2)
 const lit=x=>{
  const i=4*(row*width+x)
  return data[i]+data[i+1]+data[i+2]>395
 }
 let left=0,right=0
 while(left<width&&!lit(left))left++
 while(right<width&&!lit(width-1-right))right++
 return {left,right,width}
}

;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1920,height:912}})
  p.setDefaultTimeout(8000)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  const camera=()=>p.evaluate(()=>window.__fretStage())
  const scene=p.locator('#scene canvas')
  async function check(title){
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
   const canvas=await scene.boundingBox(),paper=await p.locator('#paper').boundingBox()
   assert(Math.abs(canvas.x-paper.x)<1&&Math.abs(canvas.width-paper.width)<1,'琴键区与谱面没有对齐')
   const {left,right,width}=keyEdges(await scene.screenshot())
   console.log(title,p.viewportSize(),{left,right,width})
   assert(Math.abs(left-right)<=2,'可见琴键左右留白不相等')
   assert(left>=3&&right>=3&&left+right<width*.1,'端键裁切或键盘没有完整显示')
  }
  await p.goto('http://127.0.0.1:48631/?song=forest')
  await p.waitForSelector('#forestTools')
  await p.locator('#seek').evaluate(e=>{e.value='2';e.dispatchEvent(new Event('input'))})
  await check('森林小屋 2s')
  const both=await camera()
  await p.click('#play')
  await p.waitForFunction(()=>Number(document.querySelector('#seek').value)>2.35)
  await p.click('#play')
  assert.equal(await camera(),both,'播放时镜头漂移')
  await p.click('#left')
  const left=await camera()
  await p.click('#right')
  assert.notEqual(await camera(),left,'左右手特写应该不同')
  await p.click('#both')
  assert.equal(await camera(),both,'切回双手后未复位')
  for(const [width,height] of [[1280,720],[900,840],[390,844],[1920,912]]){
   await p.setViewportSize({width,height})
   await check('森林小屋')
  }
  await p.click('#love')
  await check('Small Happiness')
  assert.equal(await camera(),both,'双手视角不能随曲目的音域平移')
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
