// Desktop regression: interval labels, whole-piece appreciation, MIDI learning mode, ±3 s arrow keys.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const URL='http://127.0.0.1:48631/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const ctx=await b.newContext({viewport:{width:1360,height:960}})
  await ctx.addInitScript(()=>{
   const input={id:'fake1',name:'Fake MIDI Keys',manufacturer:'Test',onmidimessage:null}
   window.__fakeMIDI={input,send(...data){if(input.onmidimessage)input.onmidimessage({data:new Uint8Array(data)})}}
   const access={inputs:new Map([['fake1',input]]),outputs:new Map(),onstatechange:null}
   navigator.requestMIDIAccess=()=>Promise.resolve(access)
  })
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push('PAGEERR '+e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push('CONSOLE '+m.text())})
  await p.goto(URL);await p.waitForTimeout(1400)
  assert.deepEqual(errors,[])

  // 1) Interval naming table
  const iv=await p.evaluate(()=>Object.fromEntries(window.__fretIntervals()))
  assert.equal(iv[1],'小二度');assert.equal(iv[3],'小三度');assert.equal(iv[4],'大三度');assert.equal(iv[5],'纯四度');assert.equal(iv[7],'纯五度')
  assert.equal(iv[12],'纯八度');assert.equal(iv[14],'大九度');assert.equal(iv[16],'大十度');assert.equal(iv[24],'纯十五度')
  console.log('[interval] 音程命名表正确')

  // 2) Double-note badges in the score and text hint
  const tags=await p.evaluate(()=>[...document.querySelectorAll('.dyadTag')].map(g=>({hand:g.dataset.hand,interval:g.dataset.interval,semi:+g.dataset.semitones,text:g.querySelector('text')?.textContent,title:g.querySelector('title')?.textContent})))
  assert(tags.length>=2,'简谱上未显示双音音程标注')
  for(const t of tags){
   assert(['大三度','小三度','纯四度','纯五度','大六度','小六度','纯八度'].includes(t.interval),'双音标注音程异常 '+JSON.stringify(t))
   assert(t.title.includes('双音')&&t.title.includes(t.interval),'双音标注缺少完整提示 '+t.title)
  }
  assert(tags.some(t=>t.interval==='大三度'&&t.text==='大三度'),'未找到大三度双音标注')
  const notesText=await p.locator('#notes').innerText()
  assert(/双音/.test(notesText)&&/(大三度|小三度|纯五度|纯八度)/.test(notesText),'当前音说明未提示双音音程：'+notesText)
  console.log('[dyad] 简谱双音标注',tags.map(t=>t.interval).join(' / '),'，#notes 含双音提示')

  // 3) Appreciation bottom sheet (pull-up card)
  const ap=await p.evaluate(()=>({
   hidden:document.getElementById('appreciation').hidden,
   display:getComputedStyle(document.getElementById('appreciation')).display,
   position:getComputedStyle(document.getElementById('appreciation')).position,
   cards:document.querySelectorAll('.apprCard').length,
   lead:document.getElementById('apprLead').textContent,
   stats:document.getElementById('apprStats').textContent,
   text:document.getElementById('apprCards').textContent,
   jumps:document.querySelectorAll('.apprJump').length,
   open:document.getElementById('appreciation').classList.contains('open'),
   expanded:document.getElementById('apprToggle').getAttribute('aria-expanded'),
   top:document.getElementById('appreciation').getBoundingClientRect().top,
   vh:innerHeight
  }))
  assert(!ap.hidden&&ap.display!=='none'&&ap.cards>=5,'全曲赏析未渲染')
  assert(ap.lead.includes('1 = B♭')&&ap.stats.includes('双音 170 处')&&ap.stats.includes('1218 个音'),'赏析摘要数据异常：'+ap.lead+' | '+ap.stats)
  assert(ap.text.includes('双音与音程')&&ap.text.includes('大三度')&&ap.text.includes('小三度')&&ap.text.includes('多音与和弦')&&ap.text.includes('和声进行'),'赏析知识点不完整')
  assert(ap.jumps>=10,'赏析缺少可点击小节示例')
  assert.equal(ap.position,'fixed','赏析区应为底部上拉卡片')
  assert.equal(ap.open,false,'赏析卡片默认应收起');assert.equal(ap.expanded,'false')
  assert(ap.top>=ap.vh-80,'收起状态应只露出卡片头部：top='+ap.top)
  const dragToggle=async dy=>{
   const tb=await p.locator('#apprToggle').boundingBox()
   const x=tb.x+tb.width/2,y=tb.y+tb.height/2
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+dy,{steps:10});await p.mouse.up();await p.waitForTimeout(500)
  }
  const sheet=()=>p.evaluate(()=>{const a=document.getElementById('appreciation'),r=a.getBoundingClientRect(),b=document.getElementById('apprBody');return{open:a.classList.contains('open'),expanded:document.getElementById('apprToggle').getAttribute('aria-expanded'),chev:document.getElementById('apprChev').textContent,top:r.top,bottom:r.bottom,height:r.height,scrollable:b.scrollHeight>=b.clientHeight}})
  await dragToggle(-240)
  let sh=await sheet()
  assert(sh.open&&sh.expanded==='true','从底部向上拖动未展开赏析卡片 '+JSON.stringify(sh))
  assert(sh.top<ap.vh-160&&sh.height>180,'展开后的卡片高度异常 '+JSON.stringify(sh))
  assert.equal(sh.chev,'下拉收起','展开后提示文案未更新')
  const jumpBar=await p.locator('.apprJump').first().getAttribute('data-bar')
  await p.locator('.apprJump').first().scrollIntoViewIfNeeded()
  await p.locator('.apprJump').first().click()
  await p.waitForTimeout(850)
  assert.equal(await p.locator('#bars .now').getAttribute('data-bar'),jumpBar,'点击赏析小节按钮未跳转到对应小节')
  const vis=await p.evaluate(()=>{const s=document.getElementById('scene').getBoundingClientRect(),a=document.getElementById('appreciation').getBoundingClientRect();return{sceneTop:Math.round(s.top),sceneBottom:Math.round(s.bottom),sheetTop:Math.round(a.top)}})
  assert(vis.sceneTop>=0&&vis.sceneBottom<=vis.sheetTop+2,'跳转后 3D 键盘未回到卡片上方可视区 '+JSON.stringify(vis))
  // tapping the handle collapses; tapping again re-opens; dragging down collapses again
  await p.locator('#apprToggle').click();await p.waitForTimeout(450)
  sh=await sheet();assert(!sh.open&&sh.expanded==='false'&&sh.chev==='上拉展开','点击卡片头部未收起')
  await p.locator('#apprToggle').click();await p.waitForTimeout(450)
  sh=await sheet();assert(sh.open,'再次点击卡片头部未展开')
  await dragToggle(190);sh=await sheet()
  assert(!sh.open&&sh.top>=ap.vh-80,'向下拖动卡片未收起 '+JSON.stringify(sh))
  console.log('[appr] 全曲赏析为底部上拉卡片：',ap.cards,'张卡片 /',ap.jumps,'个示例；上拉展开→点小节',jumpBar,'跳转并回到键盘区→收放正常')

  // 4) Desktop arrow keys seek ±3 s without hijacking focused sliders/inputs
  await p.evaluate(()=>{document.activeElement?.blur();document.getElementById('seek').value=30;document.getElementById('seek').dispatchEvent(new Event('input',{bubbles:true}))})
  await p.waitForTimeout(150)
  const now=()=>p.inputValue('#seek').then(Number)
  const t0=await now()
  await p.keyboard.press('ArrowRight');await p.waitForTimeout(150)
  const t1=await now();assert(Math.abs(t1-t0-3)<0.08,'→ 键未前进约 3 秒：'+(t1-t0).toFixed(2))
  await p.keyboard.press('ArrowLeft');await p.waitForTimeout(150)
  const t2=await now();assert(Math.abs(t2-t0)<0.08,'← 键未后退约 3 秒：'+(t2-t0).toFixed(2))
  await p.focus('#speed')
  const sp0=await p.inputValue('#speed')
  await p.keyboard.press('ArrowRight');await p.waitForTimeout(120)
  assert(Math.abs((await now())-t2)<0.08,'聚焦滑块时方向键不应改动播放位置')
  assert((+await p.inputValue('#speed'))>(+sp0),'聚焦倍速滑块时方向键应保留原生调速')
  await p.evaluate(()=>document.activeElement?.blur())
  assert.equal(await p.evaluate(()=>!!document.getElementById('seekBack')||!!document.getElementById('seekFwd')),false,'PC 端不应出现触屏 ±3 秒按钮')
  console.log('[keyboard] ←/→ 可前后 3 秒，聚焦滑块时不抢占')

  // 5) Learn mode with a simulated Web MIDI device
  await p.evaluate(()=>{document.getElementById('seek').value=0;document.getElementById('seek').dispatchEvent(new Event('input',{bubbles:true}))})
  await p.waitForTimeout(250)
  await p.locator('#learnToggle').scrollIntoViewIfNeeded()
  await p.locator('#learnToggle').click()
  await p.waitForTimeout(600)
  const L=()=>p.evaluate(()=>window.__fretLearn())
  let st=await L()
  assert.equal(st.on,true,'学习模式未进入');assert.equal(st.panelHidden,false,'学习面板未显示')
  assert(st.total>700,'学习步数异常 '+st.total)
  assert.deepEqual(st.required.slice().sort((a,b)=>a-b),[58,70,74],'第一步应要求 B♭3 / B♭4 / D5')
  assert.match(st.midi,/已连接.*Fake MIDI Keys/,'未识别模拟 MIDI 输入设备：'+st.midi)
  assert.deepEqual(st.glow.slice().sort((a,b)=>a-b),st.required.slice().sort((a,b)=>a-b),'目标琴键未高亮')
  assert.equal((await p.locator('#play').innerText()).includes('播放'),true)
  const target=st.required.slice().sort((a,b)=>a-b)
  const GREEN_GLOW=0x2bd178,GREEN=0x1c9c55,RED_GLOW=0xef4444,RED=0xc62828,GOLD_GLOW=0xb37a16
  const send=(...d)=>p.evaluate(x=>window.__fakeMIDI.send(...x),d)
  // note-off / zero-velocity must be ignored
  await send(0x80,target[0],0);await send(0x90,target[0],0)
  await p.waitForTimeout(120)
  st=await L();assert.deepEqual(st.got,[],'note-off 被误判为按键');assert.deepEqual(st.live,{},'0 力度不应点亮琴键')
  // correct note while paused: the on-screen key lights green and stays green while held
  await send(0x90,target[0],96);await p.waitForTimeout(160)
  st=await L()
  assert.deepEqual(st.got,[target[0]],'按对第一个音未记录')
  assert.equal(st.pos,0,'只按对一个音就进入了下一步')
  assert.equal(st.live[target[0]],'ok','弹对时未实时显示按键')
  assert.equal(st.tones[target[0]]?.glow,GREEN_GLOW,'按对的琴键未显示绿色 '+JSON.stringify(st.tones[target[0]]))
  assert.equal(st.tones[target[0]]?.color,GREEN,'按对的琴键底色未变绿')
  assert.match(await p.locator('#learnFeedback').innerText(),/✔/,'按对没有提示')
  for(const m of target.slice(1))assert.equal(st.tones[m]?.glow,GOLD_GLOW,'待弹目标未保持琥珀色高亮')
  // release: the green key fades only after the minimum display time
  await send(0x80,target[0],0);await p.waitForTimeout(420)
  st=await L();assert.deepEqual(st.live,{},'松开琴键后实时高亮未清除')
  assert.equal(st.tones[target[0]]?.glow,GREEN_GLOW,'已按对的音松开后应保持绿色直到进入下一步')
  assert.equal(st.glow.length,3,'松开后应仍只有本步 3 个目标音高亮 '+JSON.stringify(st.glow))
  // wrong key while paused: lights red on the on-screen keyboard until released
  await send(0x90,61,90);await p.waitForTimeout(160)
  st=await L();assert.equal(st.mistakes,1,'弹错未计入错误');assert.equal(st.accuracy,50,'正确率计算异常 '+st.accuracy)
  assert.equal(st.live[61],'bad','弹错时未实时显示在画面键盘上')
  assert.equal(st.tones[61]?.glow,RED_GLOW,'弹错的琴键未显示红色 '+JSON.stringify(st.tones[61]))
  assert.equal(st.tones[61]?.color,RED,'弹错的琴键底色未变红')
  assert.match(await p.locator('#learnFeedback').innerText(),/✘/,'弹错没有提示')
  assert.equal(st.pos,0,'弹错不应跳步')
  await send(0x80,61,0);await p.waitForTimeout(420)
  st=await L();assert.equal(st.live[61],undefined,'松开错误琴键后红色未清除');assert.equal(st.tones[61],undefined,'错误琴键未恢复原色')
  assert.equal(st.mistakes,1,'松开琴键不应重复计错')
  // finish step 1; held correct notes stay green, the next target turns amber
  for(const m of target.slice(1)){await send(0x90,m,96);await p.waitForTimeout(160)}
  st=await L()
  assert.equal(st.pos,1,'按对全部音后未自动进入下一步')
  assert.equal(st.correct,3,'正确按键计数异常 '+st.correct)
  assert(st.frame>0,'当前步骤未移动到第 2 个起音')
  assert.deepEqual(st.required.slice().sort((a,b)=>a-b),[65],'第二步目标应为 F4')
  assert.match(await p.locator('#learnProgress').innerText(),/第 2 \//,'进度文案未更新')
  assert.equal(st.live[target[1]],'ok','刚弹对的音应保持绿色显示');assert.equal(st.live[target[2]],'ok')
  assert.equal(st.tones[target[1]]?.glow,GREEN_GLOW,'刚弹对的琴键应显示绿色')
  assert.equal(st.tones[65]?.glow,GOLD_GLOW,'下一步目标未高亮为待弹琥珀色')
  for(const m of target.slice(1))await send(0x80,m,0)
  await p.waitForTimeout(420)
  st=await L();assert.deepEqual(st.live,{},'松开后实时高亮未清除')
  assert.deepEqual(st.glow,[65],'下一步目标琴键未重新高亮')
  assert.equal((await p.locator('#play').innerText()).includes('播放'),true,'学习模式不应自动开始播放')
  // prev / next step navigation
  await p.locator('#next').click();await p.waitForTimeout(250)
  assert.equal((await L()).pos,2,'学习模式 ▶ 未进入下一步')
  await p.locator('#prev').click();await p.waitForTimeout(250)
  assert.equal((await L()).pos,1,'学习模式 ◀ 未返回上一步')
  // skip and restart
  await p.locator('#learnSkip').click();await p.waitForTimeout(250)
  st=await L();assert.equal(st.pos,2,'跳过本步失败');assert.equal(st.skipped,1,'跳过计数异常')
  await p.locator('#learnRestart').click();await p.waitForTimeout(300)
  st=await L();assert.equal(st.pos,0,'重来未回到本小节第一步');assert.equal(st.mistakes,0,'重来未清零错误');assert.equal(st.correct,0,'重来未清零正确数')
  await p.locator('#learnExit').click();await p.waitForTimeout(250)
  st=await L();assert.equal(st.on,false,'退出学习模式失败');assert.equal(st.panelHidden,true,'退出后面板仍显示');assert.deepEqual(st.glow,[],'退出后琴键高亮未清除');assert.deepEqual(st.live,{},'退出后实时按键状态未清除');assert.deepEqual(st.tones,{},'退出后琴键颜色未恢复')
  assert.equal(await p.locator('#learnToggle').innerText(),'学习模式','退出后按钮文案未恢复')
  assert.deepEqual(errors,[],'学习模式过程页面报错')
  console.log('[learn] MIDI 模拟：正确/错误/和弦完成/上下步/跳过/重来/退出全部通过，步数',st.total)

  // 6) No Web MIDI support fallback message
  const ctx2=await b.newContext({viewport:{width:1280,height:860}})
  await ctx2.addInitScript(()=>{Object.defineProperty(navigator,'requestMIDIAccess',{value:undefined,configurable:true})})
  const q=await ctx2.newPage();await q.goto(URL);await q.waitForTimeout(1100)
  await q.locator('#learnToggle').scrollIntoViewIfNeeded();await q.locator('#learnToggle').click();await q.waitForTimeout(350)
  assert.match(await q.locator('#learnMidi').innerText(),/不支持 Web MIDI/,'无 Web MIDI 时未提示降级')
  assert.equal(await q.evaluate(()=>window.__fretLearn().on),true,'无 Web MIDI 时学习面板未开启')
  await q.locator('#learnExit').click()
  await ctx2.close();await ctx.close()
  console.log('[fallback] 无 Web MIDI 时提示改用点按画面琴键')
  console.log('learncheck OK')
 }finally{await b.close()}
})()
