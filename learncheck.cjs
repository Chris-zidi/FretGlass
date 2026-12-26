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
  // 拉条可自由停在任意高度：向上拖多少就露出多少，不吸附回全开/收起
  await dragToggle(-240)
  let sh=await sheet()
  assert(sh.open&&sh.expanded==='true','从底部向上拖动未展开赏析卡片 '+JSON.stringify(sh))
  assert(Math.abs(sh.height-294)<=12,'卡片应停在松手时的高度（自由调节），实际 '+Math.round(sh.height))
  assert.equal(sh.chev,'下拉收起','展开后提示文案未更新')
  await dragToggle(120)
  sh=await sheet()
  assert(sh.open&&Math.abs(sh.height-174)<=12,'向下拖到中间应停在中间，不应回弹到全开或收起 '+JSON.stringify(sh))
  await dragToggle(-700)
  sh=await sheet()
  const fullH=sh.height
  assert(sh.open&&fullH>=ap.vh*0.5,'继续向上拖到顶应到最大高度 '+JSON.stringify(sh))
  // 赏析链接写在句子里，并标明跳到的那一节是什么（音程/和弦/级数），不再把“第 N 小节”堆在卡片末尾
  const chips=p.locator('#apprCards .apprJump:not(.apprTag)')
  const nChips=await chips.count()
  const meta=[]
  for(let i=0;i<nChips;i++)meta.push(await chips.nth(i).evaluate(b=>({bar:+b.dataset.bar,span:+(b.dataset.span||1),label:b.textContent.trim(),title:b.title})))
  assert(nChips>=25,'赏析内联小节链接过少：'+nChips)
  assert(meta.every(m=>/^第 \d+ 小节· .+/.test(m.label)),'小节链接缺少具体内容标注：'+meta.find(m=>!/^第 \d+ 小节· .+/.test(m.label))?.label)
  assert(meta.some(m=>/小三度|大三度/.test(m.label)),'音程链接未标注音程度数与名称')
  assert(meta.some(m=>/第 \d+ 小节· (Gm|Dm|E♭m|F|G♭|B♭)/.test(m.label)),'和弦链接未标注对应和弦：'+meta.map(m=>m.label).slice(0,12).join(' | '))
  assert(meta.every(m=>/自动循环/.test(m.title)),'小节链接缺少循环试听提示')
  const cardText=await p.locator('#apprCards').innerText()
  assert(/降六级|降七级|五级|一级/.test(cardText),'级数缺少中文读法')
  assert(/一级 → 五级|五级 → 一级|四级|六级/.test(cardText),'和声进行缺少“几级到几级”的中文说明')
  assert(/和声位置/.test(cardText)&&/双手/.test(cardText)&&/(仅左手|左手)/.test(cardText)&&/(仅右手|右手)/.test(cardText),'赏析未说明和声位置（左手 / 右手 / 双手）')
  assert(meta.some(m=>/·(双手|左手|右手)/.test(m.label)),'小节/进行链接未标出和声落在哪只手：'+meta.slice(0,8).map(m=>m.label).join(' | '))
  assert.equal(await p.locator('.apprEx').count(),0,'“去听”按钮仍堆在卡片末尾')
  // 点句中链接：跳到那一小节，自动设 A/B 并把这一段循环播放
  const state=()=>p.evaluate(()=>({now:+document.getElementById('bars').querySelector('.now')?.dataset.bar,picked:[...document.querySelectorAll('#bars .picked')].map(b=>+b.dataset.bar),a:document.getElementById('a').textContent,b:document.getElementById('b').textContent,playing:document.getElementById('play').innerText.includes('暂停'),seek:+document.getElementById('seek').value}))
  const iDyad=meta.findIndex(m=>/小三度|大三度/.test(m.label)&&m.span===1)
  await chips.nth(iDyad).scrollIntoViewIfNeeded();await p.waitForTimeout(250)
  const y0=await p.evaluate(()=>window.scrollY)
  await chips.nth(iDyad).click();await p.waitForTimeout(800)
  const cy=meta[iDyad]
  let ls=await state()
  assert.equal(ls.now,cy.bar,'点句中链接未跳到对应小节')
  assert.deepEqual(ls.picked,[cy.bar],'单小节链接未把这一小节圈为循环：'+JSON.stringify(ls.picked))
  assert(/^A \d/.test(ls.a)&&/^B \d/.test(ls.b)&&ls.playing,'点小节链接后未自动开启 A/B 循环播放：'+JSON.stringify(ls))
  const y1=await p.evaluate(()=>window.scrollY)
  assert.equal(y1,y0,'点跳转链接不应强制滚动/跳回居中（只需跳进度）：'+y0+' -> '+y1)
  // 和声进行链接：连前一小节一起圈起来（两小节循环）
  const iProg=meta.findIndex(m=>m.span===2)
  assert(iProg>=0,'和声进行链接缺少前一小节→这一小节的循环跨度')
  await chips.nth(iProg).scrollIntoViewIfNeeded();await p.waitForTimeout(250)
  const y2=await p.evaluate(()=>window.scrollY)
  await chips.nth(iProg).click();await p.waitForTimeout(700)
  assert.equal(await p.evaluate(()=>window.scrollY),y2,'点和声进行链接不应滚动页面')
  ls=await state()
  const pj=meta[iProg]
  assert.equal(ls.picked.length,2,'和弦进行链接未把前一小节到这一小节一起圈起来：'+JSON.stringify(ls.picked))
  assert.equal(ls.picked[1],pj.bar,'和弦进行循环结束小节应为链接指向的小节')
  assert(ls.picked[0]<pj.bar,'和弦进行循环起点应为前一小节')
  assert(ls.now===ls.picked[0],'点和弦进行链接后应从循环段开头播放：'+JSON.stringify(ls))
  assert(/^A \d/.test(ls.a)&&/^B \d/.test(ls.b)&&ls.playing,'和弦进行链接未自动开启 A/B 循环播放')
  // 左手 / 右手同时按下的多音：五线谱首调数字上下叠放（不并排），且高音在上
  const checkStack=async hand=>{
   const ds=await p.evaluate(h=>[...document.querySelectorAll('.movableDegree[data-hand="'+h+'"]')].map(g=>{const t=g.querySelector('text');return{midi:+g.dataset.midi,x:+t.getAttribute('x'),y:+t.getAttribute('y')}}),hand)
   const byX={}
   for(const d of ds)(byX[Math.round(d.x)]??=[]).push(d)
   const groups=Object.values(byX).filter(g=>g.length>1)
   assert(groups.length>0,(hand?'右手':'左手')+'同时按下多音的样本未出现在五线谱上')
   for(const g of groups){
    assert.equal(new Set(g.map(d=>Math.round(d.x))).size,1,(hand?'右手':'左手')+'同时按下的首调数字未对齐同一列')
    assert.equal(new Set(g.map(d=>Math.round(d.y))).size,g.length,(hand?'右手':'左手')+'同时按下的首调数字仍并排（应上下分开）：'+JSON.stringify(g))
    const s=[...g].sort((a,b)=>a.midi-b.midi)
    for(let i=1;i<s.length;i++)assert(s[i].y<s[i-1].y,'同时按下的高音应在低音上方：'+JSON.stringify(s))
   }
  }
  const iLeftHand=meta.findIndex(m=>m.span===1&&/左手/.test(m.title))
  assert(iLeftHand>=0,'赏析里找不到左手双音链接样本')
  await chips.nth(iLeftHand).scrollIntoViewIfNeeded();await chips.nth(iLeftHand).click();await p.waitForTimeout(520)
  await checkStack(0)
  const iRightHand=meta.findIndex(m=>m.span===1&&/右手/.test(m.title))
  assert(iRightHand>=0,'赏析里找不到右手双音链接样本')
  await chips.nth(iRightHand).scrollIntoViewIfNeeded();await chips.nth(iRightHand).click();await p.waitForTimeout(520)
  await checkStack(1)
  // 音名颜色：右手紫、左手黄（与下方首调数字一致）
  const pitchColors=await p.evaluate(()=>[...new Set([...document.querySelectorAll('.fixedPitch text')].map(t=>t.getAttribute('fill')))])
  assert(pitchColors.includes('#c599ff')&&pitchColors.includes('#ffae68'),'左右手音名未按手别着色（右手紫 / 左手黄）：'+JSON.stringify(pitchColors))
  // 行分组：右手音名 + 右手首调在五线谱上方，左手首调 + 左手音名在五线谱下方，左右手不再交叉排列
  const rows=await p.evaluate(()=>{
   const ys=(sel,fill)=>[...document.querySelectorAll('#staff '+sel+' text')].filter(t=>!fill||t.getAttribute('fill')===fill).map(t=>+t.getAttribute('y'))
   return {rp:ys('.fixedPitch','#c599ff'),rd:ys('.movableDegree[data-hand="1"]'),ld:ys('.movableDegree[data-hand="0"]'),lp:ys('.fixedPitch','#ffae68')}
  })
  assert(rows.rp.length&&rows.rd.length&&Math.max(...rows.rp)<Math.min(...rows.rd),'右手音名与右手首调未排在五线谱上方同一组：'+JSON.stringify(rows))
  if(rows.ld.length&&rows.lp.length){
   assert(Math.min(...rows.ld)>277,'左手首调应在低音谱表下方：'+JSON.stringify(rows.ld))
   assert(Math.max(...rows.ld)<Math.min(...rows.lp),'左手首调与左手音名未上下排在一起（都在五线谱下方）：'+JSON.stringify({ld:rows.ld,lp:rows.lp}))
  }
  // 文字避让：和弦名不压音程胶囊 / 首调数字，音程胶囊不压首调数字
  const clashes=await p.evaluate(()=>{
   const items=[]
   for(const r of document.querySelectorAll('.dyadTag rect')){const x=+r.getAttribute('x'),y=+r.getAttribute('y'),w=+r.getAttribute('width'),h=+r.getAttribute('height');items.push({k:'pill',x0:x,x1:x+w,y0:y,y1:y+h})}
   for(const g of document.querySelectorAll('.chordBox')){const t=g.querySelector('text'),fs=+t.getAttribute('font-size');const lw=[...t.textContent].reduce((a,c)=>a+(c.charCodeAt(0)>255?11:8),0);const x=+t.getAttribute('x'),y=+t.getAttribute('y');items.push({k:'chord',x0:x,x1:x+lw,y0:y-fs*.82,y1:y+fs*.2})}
   for(const g of document.querySelectorAll('.movableDegree')){const t=g.querySelector('text'),fs=+t.getAttribute('font-size');const x=+t.getAttribute('x'),y=+t.getAttribute('y'),lw=[...t.textContent].reduce((a,c)=>a+(c.charCodeAt(0)>255?fs:fs*.6),0);items.push({k:'degree',x0:x-lw/2,x1:x+lw/2,y0:y-fs*.82,y1:y+fs*.18})}
   const ov=(a,b)=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>0.5&&Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>0.5
   const bad=[]
   for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
    const A=items[i],B=items[j];if(A.k===B.k)continue
    if(![ 'chord','pill','degree'].includes(A.k)||![ 'chord','pill','degree'].includes(B.k))continue
    if(ov(A,B))bad.push(A.k+'×'+B.k)
   }
   return {bad,pills:items.filter(i=>i.k==='pill').length,chords:items.filter(i=>i.k==='chord').length}
  })
  assert.equal(clashes.bad.length,0,'五线谱文字仍然重叠：'+JSON.stringify(clashes))
  // 停掉播放并取消循环，检查五线谱上的和弦虚线与亮光
  await p.locator('#play').click();await p.waitForTimeout(150)
  await p.locator('#clear').click();await p.waitForTimeout(150)
  const moment=await p.evaluate(()=>{const ms=window.__fretChordMoments();return ms.find(m=>m.notes>=3&&m.both)||ms.find(m=>m.notes>=3)||ms[0]})
  assert(moment,'未找到和弦/双手同时发声样本')
  await p.evaluate(at=>{const s=document.getElementById('seek');s.value=at;s.dispatchEvent(new Event('input',{bubbles:true}))},moment.at)
  await p.waitForTimeout(420)
  const fx=await p.evaluate(()=>({info:window.__fretChordFx(),boxes:window.__fretChordBoxes(),glow:!!document.querySelector('.chordFx .chordGlow'),ring:!!document.querySelector('.chordFx .chordRing'),badge:document.querySelector('.chordFx .chordBadge text')?.textContent||'',hotChord:document.querySelector('.chordBox.hot')?.dataset.chord||'',hotDash:document.querySelector('.chordBox.hot rect')?.getAttribute('stroke-dasharray')||''}))
  assert(fx.info&&/和弦|同时发声/.test(fx.info.label)&&/双手同时|左手|右手/.test(fx.info.label),'和弦提示未写明和弦与左右手：'+JSON.stringify(fx.info))
  assert(fx.glow&&fx.ring&&fx.badge===fx.info.label,'五线谱上和弦亮光/标签未出现：'+JSON.stringify({glow:fx.glow,ring:fx.ring,badge:fx.badge,info:fx.info}))
  assert(fx.hotChord&&fx.hotDash.includes('5'),'和弦位置未用虚线框起来并写和弦名：'+JSON.stringify({hotChord:fx.hotChord,hotDash:fx.hotDash,boxes:fx.boxes.length}))
  assert(fx.boxes.length>=1&&fx.boxes.some(b=>b.chord===fx.hotChord&&b.hot),'当前和弦的虚线框未高亮')
  console.log('[score] 左右手首调数字上下叠放、音名右手紫/左手黄、和弦虚线框与亮光（'+fx.info.label+'）通过')
  // 点击头部收起；再点一次回到最大高度；拖到中间停住；拖到底才收起
  await p.locator('#apprToggle').click();await p.waitForTimeout(450)
  sh=await sheet();assert(!sh.open&&sh.expanded==='false'&&sh.chev==='上拉展开','点击卡片头部未收起 '+JSON.stringify(sh))
  await p.locator('#apprToggle').click();await p.waitForTimeout(450)
  sh=await sheet();assert(sh.open&&Math.abs(sh.height-fullH)<=4,'再次点击卡片头部未展开到最大高度 '+JSON.stringify(sh))
  await dragToggle(190);sh=await sheet()
  assert(sh.open&&Math.abs(sh.height-(fullH-190))<=12,'从全开往下拖应停在中间高度（自由调节）'+JSON.stringify(sh))
  await dragToggle(900);sh=await sheet()
  assert(!sh.open&&sh.top>=ap.vh-80,'一直拖到底才应收起 '+JSON.stringify(sh))
  console.log('[appr] 赏析为自由高度上拉卡片：',ap.cards,'张卡片 /',nChips,'个句中链接（标注音程·和弦·级数）；拖动停在任意高度；点和弦/音程即跳转并自动 A/B 循环播放')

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
