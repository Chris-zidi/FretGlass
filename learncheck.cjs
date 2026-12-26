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

  // 3) Whole-piece appreciation section
  const ap=await p.evaluate(()=>({
   hidden:document.getElementById('appreciation').hidden,
   display:getComputedStyle(document.getElementById('appreciation')).display,
   cards:document.querySelectorAll('.apprCard').length,
   lead:document.getElementById('apprLead').textContent,
   stats:document.getElementById('apprStats').textContent,
   text:document.getElementById('apprCards').textContent,
   jumps:document.querySelectorAll('.apprJump').length
  }))
  assert(!ap.hidden&&ap.display!=='none'&&ap.cards>=5,'全曲赏析未渲染')
  assert(ap.lead.includes('1 = B♭')&&ap.stats.includes('双音 170 处')&&ap.stats.includes('1218 个音'),'赏析摘要数据异常：'+ap.lead+' | '+ap.stats)
  assert(ap.text.includes('双音与音程')&&ap.text.includes('大三度')&&ap.text.includes('小三度')&&ap.text.includes('多音与和弦')&&ap.text.includes('和声进行'),'赏析知识点不完整')
  assert(ap.jumps>=10,'赏析缺少可点击小节示例')
  const jumpBar=await p.locator('.apprJump').first().getAttribute('data-bar')
  await p.locator('.apprJump').first().scrollIntoViewIfNeeded()
  await p.locator('.apprJump').first().click()
  await p.waitForTimeout(350)
  assert.equal(await p.locator('#bars .now').getAttribute('data-bar'),jumpBar,'点击赏析小节按钮未跳转到对应小节')
  console.log('[appr] 全曲赏析卡片',ap.cards,'张，示例按钮',ap.jumps,'个，点击跳转第',jumpBar,'小节通过')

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
  // note-off / zero-velocity must be ignored
  await p.evaluate(m=>window.__fakeMIDI.send(0x80,m,0),target[0])
  await p.evaluate(m=>window.__fakeMIDI.send(0x90,m,0),target[0])
  await p.waitForTimeout(120)
  assert.deepEqual((await L()).got,[],'note-off 被误判为按键')
  // one correct note
  await p.evaluate(m=>window.__fakeMIDI.send(0x90,m,96),target[0])
  await p.waitForTimeout(160)
  st=await L()
  assert.deepEqual(st.got,[target[0]],'按对第一个音未记录')
  assert.equal(st.pos,0,'只按对一个音就进入了下一步')
  // wrong note
  await p.evaluate(()=>window.__fakeMIDI.send(0x90,61,90))
  await p.waitForTimeout(160)
  st=await L();assert.equal(st.mistakes,1,'弹错未计入错误');assert.equal(st.accuracy,50,'正确率计算异常 '+st.accuracy)
  assert.match(await p.locator('#learnFeedback').innerText(),/✘/,'弹错没有提示')
  assert.equal(st.pos,0,'弹错不应跳步')
  // finish the remaining notes of step 1
  for(const m of target.slice(1)){await p.evaluate(x=>window.__fakeMIDI.send(0x90,x,96),m);await p.waitForTimeout(160)}
  st=await L()
  assert.equal(st.pos,1,'按对全部音后未自动进入下一步')
  assert.equal(st.correct,3,'正确按键计数异常 '+st.correct)
  assert(st.frame>0,'当前步骤未移动到第 2 个起音')
  assert.deepEqual(st.required.slice().sort((a,b)=>a-b),[65],'第二步目标应为 F4')
  assert.match(await p.locator('#learnProgress').innerText(),/第 2 \//,'进度文案未更新')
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
  st=await L();assert.equal(st.on,false,'退出学习模式失败');assert.equal(st.panelHidden,true,'退出后面板仍显示');assert.deepEqual(st.glow,[],'退出后琴键高亮未清除')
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
