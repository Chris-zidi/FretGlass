// Verifies the staff toggle (compact note rows), draggable region handles and
// the green glow on struck chord-tone keys. Run: node viewcheck.cjs
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1180,height:820}})
  p.setDefaultTimeout(10000)
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.goto(site+'?song=small')
  await p.waitForSelector('#chordRail .now')
  await p.waitForTimeout(250)
  // Clear any previously saved layout so defaults are measured.
  await p.evaluate(()=>localStorage.removeItem('fretLayout'))
  await p.reload();await p.waitForSelector('#chordRail .now');await p.waitForTimeout(250)

  // 1) Staff toggle: compact rows keep both hands' names + degrees without staves.
  assert.equal(await p.locator('#staffToggle').getAttribute('aria-pressed'),'false','默认应显示五线谱')
  const before=await p.evaluate(()=>window.__fretLayout())
  assert(before.paper>300,'正常模式五线谱区应有足够高度：'+JSON.stringify(before))
  const normalBox=await p.evaluate(()=>document.querySelector('#staff svg').getAttribute('viewBox'))
  assert.equal(normalBox.split(' ')[3],'496','正常五线谱 viewBox 高应为 496')
  await p.click('#staffToggle');await p.waitForTimeout(350)
  assert.equal(await p.locator('#staffToggle').getAttribute('aria-pressed'),'true','点击后应进入紧凑模式')
  assert.equal(await p.evaluate(()=>document.body.classList.contains('staffOff')),true)
  const after=await p.evaluate(()=>({lay:window.__fretLayout(),vb:document.querySelector('#staff svg').getAttribute('viewBox'),
   fp:document.querySelectorAll('#staff .fixedPitch').length,md:document.querySelectorAll('#staff .movableDegree').length,
   bravura:[...document.querySelectorAll('#staff svg text')].filter(t=>t.getAttribute('font-family')==='Bravura').length}))
  assert(after.lay.paper<200,'紧凑模式应压扁谱面区高度：'+JSON.stringify(after.lay))
  assert.equal(after.vb.split(' ')[3],String(after.lay.paper),'紧凑模式 viewBox 高度应等于实际像素高度：'+after.vb)
  assert(after.fp>0&&after.md>0,'紧凑模式仍须显示上下两手的音名与首调：'+JSON.stringify(after))
  assert.equal(after.bravura,0,'紧凑模式不再绘制五线谱符头/谱号')
  assert.equal(await p.evaluate(()=>localStorage.getItem('hideStaff')),'1','开关状态应保存')
  await p.reload();await p.waitForSelector('#chordRail .now');await p.waitForTimeout(250)
  assert.equal(await p.evaluate(()=>document.body.classList.contains('staffOff')),true,'刷新后仍保持隐藏五线谱')
  await p.click('#staffToggle');await p.waitForTimeout(300)
  assert.equal(await p.evaluate(()=>document.body.classList.contains('staffOff')),false)

  // 2) Draggable handles: readout while dragging, persisted size, double-click reset.
  assert.equal(await p.locator('.splitHandle').count(),3,'应有三条可拖拽分隔栏（五线谱/琴键/和弦）')
  for(const kind of ['paper','scene','card']){
   const handle=p.locator('.splitHandle[data-split='+kind+']')
   await handle.evaluate(el=>el.scrollIntoView({block:'center'}))
   await p.waitForTimeout(120)
   const box=await handle.boundingBox()
   const before=await p.evaluate(()=>window.__fretLayout())
   await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down()
   await p.mouse.move(box.x+box.width/2,box.y+box.height/2+(kind==='card'?-48:56),{steps:6})
   const read=await handle.locator('.splitRead').textContent()
   assert(/^[^ ]+ \d+px$/.test(read),'拖动时应显示当前尺寸：'+read)
   await p.mouse.up();await p.waitForTimeout(150)
   const now=await p.evaluate(()=>window.__fretLayout())
   assert(now[kind]>before[kind]+20,'拖动后 '+kind+' 应变大：'+JSON.stringify({before,now}))
   assert.equal(await handle.evaluate(el=>el.classList.contains('dragging')),false,'松手后应结束拖动态')
   assert.equal((await handle.locator('.splitRead').textContent()).trim(),'','松手后读数应清空')
  }
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('fretLayout')||'{}'))
  assert(saved.scene>280&&saved.card>210&&saved.paper>470,'尺寸应全局保存：'+JSON.stringify(saved))
  await p.reload();await p.waitForSelector('#chordRail .now');await p.waitForTimeout(250)
  const restored=await p.evaluate(()=>window.__fretLayout())
  assert(restored.scene>280&&restored.card>210,'刷新后应沿用拖动后的尺寸：'+JSON.stringify(restored))
  await p.locator('.splitHandle[data-split=scene]').dblclick()
  await p.waitForTimeout(150)
  assert.equal((await p.evaluate(()=>JSON.parse(localStorage.getItem('fretLayout')||'{}'))).scene,undefined,'双击应恢复默认尺寸')

  // 3) Green glow on struck chord tones.
  await p.click('#play')
  let glow=null
  for(let i=0;i<45;i++){
   await p.waitForTimeout(70)
   const g=await p.evaluate(()=>window.__fretGlow?.()||[])
   if(g.length){glow=g;break}
  }
  assert(glow&&glow.length,'弹到和弦内音时琴键顶端应冒绿光')
  assert(glow.every(x=>x.glow>0),'命中内音应有键顶光晕：'+JSON.stringify(glow))
  // 和弦卡联动：弹到哪个内音，当前卡片上那一格就闪绿。
  let litSeen=0
  for(let i=0;i<25&&!litSeen;i++){
   await p.waitForTimeout(60)
   litSeen=await p.locator('#chordRail button.now .deg b.lit,#chordRail button.now .fix i.lit').count()
  }
  assert(litSeen>0,'弹到内音时和弦卡对应格应闪绿')
  let decayed=false
  for(let i=0;i<40;i++){
   await p.waitForTimeout(60)
   const later=await p.evaluate(()=>window.__fretGlow?.()||[])
   if(later.every(x=>(x.glow||0)<.6)){decayed=true;break}
  }
  assert(decayed,'光效应应随余音衰减消失')
  // 绿光开关：关掉后不再出现任何发光，恢复后照旧。
  await p.click('#glowToggle')
  assert.equal(await p.locator('#glowToggle').getAttribute('aria-pressed'),'false','绿光开关应进入关闭态')
  await p.click('#play');await p.waitForTimeout(120)
  let leaked=[]
  for(let i=0;i<30;i++){
   await p.waitForTimeout(80)
   leaked=await p.evaluate(()=>window.__fretGlow?.()||[])
   if(leaked.length)break
  }
  assert.equal(leaked.length,0,'关闭绿光后不应再发光：'+JSON.stringify(leaked))
  await p.click('#play');await p.click('#glowToggle')
  assert.equal(await p.locator('#glowToggle').getAttribute('aria-pressed'),'true','重新打开绿光开关')
  await p.click('#play')
  assert.deepEqual(errors,[],'页面不应有 JS 错误：'+errors.join(' | '))
  console.log('Staff toggle, draggable regions and chord-tone glow OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
