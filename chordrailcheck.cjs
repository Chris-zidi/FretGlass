// Browser check for the four live chord positions. Use --all to visit every
// registered take, plus the older piano, video and classical score formats.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const site=process.env.FRET_URL||'http://127.0.0.1:48631/'
const deep=process.argv.includes('--deep'),all=deep||process.argv.includes('--all')
const catalog=require('./take_catalog.cjs')
const sample=['sweet-memories','kaiyu','first','forest','small','moonlight','chopin','bach']
const songs=all?[...new Set([...sample,'date','genshin','luft','lilac',...Object.keys(catalog)])]:sample

async function check(page){
 const seek=async t=>page.locator('#seek').evaluate((el,at)=>{
  el.value=at
  el.dispatchEvent(new Event('input'))
 },t)
 const slots=()=>page.locator('#chordRail button').evaluateAll(buttons=>buttons.map(btn=>({
  name:btn.querySelector('strong').textContent,bar:+btn.dataset.bar,at:+btn.dataset.at,
  now:btn.classList.contains('now'),next:btn.classList.contains('next'),
  progress:Number(btn.querySelector('i.prog').style.transform.match(/\(([\d.]+)\)/)?.[1]||0),
  overflow:btn.scrollWidth>btn.clientWidth+1||btn.scrollHeight>btn.clientHeight+1
 })))
 const verify=async(label,tail=false)=>{
  const cells=await slots(),now=cells.findIndex(c=>c.now)
  assert.equal(cells.length,4,label)
  assert.equal(cells.filter(c=>c.now).length,1,label)
  assert.equal(cells.filter(c=>c.next).length,tail?0:1,label)
  assert(cells.every((c,j)=>!c.overflow&&c.name&&(!j||c.at>cells[j-1].at)),label+' '+JSON.stringify(cells))
  assert.equal(cells[now].bar,Number(await page.locator('#bars .now').getAttribute('data-bar')),label)
  if(tail)assert.equal(now,3,label)
  return cells[now]
 }
 for(const id of songs){
  await page.goto(site+'?song='+id)
  await page.waitForSelector('#chordRail .now')
  const duration=Number(await page.locator('#seek').getAttribute('max'))
  await verify(id+' opening')
  await seek(duration*.48)
  await verify(id+' middle')
  await seek(duration-.01)
  await verify(id+' end',true)
  if(deep&&catalog[id]){
   const {bars}=catalog[id]
   const expected=bars.flatMap(b=>b.chords.map((chord,j)=>({
    at:b.chordTimes[j],bar:b.bar,name:chord.replaceAll('#','♯').replaceAll('b','♭')
   })).filter((row,j,raw)=>!j||raw[j-1].name!==row.name))
   const error=await page.evaluate(({expected,duration})=>{
    const seek=document.querySelector('#seek')
    for(const [i,item] of expected.entries()){
     const stop=expected[i+1]?.at??duration
     seek.value=(item.at+stop)/2
     seek.dispatchEvent(new Event('input'))
     const buttons=[...document.querySelectorAll('#chordRail button')]
     const active=buttons.findIndex(b=>b.classList.contains('now'))
     if(active<0||buttons.length!==4)return {item,active}
     for(const [j,el] of buttons.entries()){
      const row=expected[i-active+j]
      if(row?.bar!==+el.dataset.bar||row?.at!==+el.dataset.at||row?.name!==el.querySelector('strong').textContent||
         el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)return {item,j,expected:row,got:el.title}
     }
     const frac=parseFloat(buttons[active].querySelector('i.prog').style.transform.split('(')[1])
     if(!(Math.abs(frac-.5)<.005))return {item,frac}
    }
   },{expected,duration})
   assert(!error,id+' '+JSON.stringify(error))
  }
  if(id==='sweet-memories'){
   await seek(1)
   assert.equal((await page.locator('#chordRail button.now em.link').textContent()).trim(),'','普通起始大三和弦卡片不显示连接徽章')
   assert.equal(await page.locator('#chordInfo').count()===0||await page.locator('#chordInfo').evaluate(el=>!el.open),true,'未点击徽章时解析弹窗不应打开')
   await seek(54.2)
   const cur=await verify(id)
   assert.equal(cur.bar,16)
   assert.equal(cur.name,'D♯m7')
   assert(Math.abs(cur.progress-(54.2-52.699)/(56.179-52.699))<.001)
   // Every sounding chord cell lists only the chord tones that actually occur
   // in its bar: scale number on top, note name underneath, no octave digits.
   const toneCells=await page.locator('#chordRail button').evaluateAll(bs=>bs.map(b=>({deg:(b.querySelector('.tones .deg')?.textContent||'').trim(),fix:(b.querySelector('.tones .fix')?.textContent||'').trim()})))
   assert(toneCells.every(t=>t.deg&&t.fix),'和弦卡片缺少内音：'+JSON.stringify(toneCells))
   assert(toneCells.every(t=>/^[1-7♭♯\s]+$/.test(t.deg)&&/^[A-G♭♯\s]+$/.test(t.fix)&&!/\d/.test(t.fix)),'卡片应是上首调数字下英文音名且无八度数字：'+JSON.stringify(toneCells))
   assert(toneCells.every(t=>{const d=t.deg.split(/\s+/),f=t.fix.split(/\s+/);return d.length===f.length&&new Set(d).size===d.length&&new Set(f).size===f.length}),'同一音级/音名不应重复：'+JSON.stringify(toneCells))
   assert.match(toneCells[2].fix,/G♯|A♭/,'G♯ 和弦内音应含根音：'+toneCells[2].fix)
   await page.locator('#chordRail .next').click()
   const next=await verify(id)
   assert.equal(next.at,56.179)
   assert.equal(next.name,'G♯')
   assert.match(await page.textContent('#rangeText'),/循环 第 17 小节 · G♯ 和弦/)
   assert.match(await page.textContent('#play'),/暂停/)
   assert.equal(await page.locator('#chordRail .picked').count(),2,'同小节的两个和弦格都应标为循环区')
   const toneLine=await page.textContent('#chordTones')
   assert.match(toneLine,/当前 G♯ 和弦内音/,'和弦内音清单未跟随当前和弦：'+toneLine)
   assert.match(toneLine,/首调/,'内音清单应标首调：'+toneLine)
   assert.match(toneLine,/固定调/,'内音清单应标固定调：'+toneLine)
   assert.match(toneLine,/G♯|A♭/,'内音清单带音名：'+toneLine)
   assert.equal(await page.locator('#loopChord').getAttribute('aria-pressed'),'true','循环当前和弦按钮应处于按下态')
   // 卡片徽章：进入 G♯ 的连接徽章 + 「接下来」下一小节乐理提示，均可点击弹解析。
   const badgeText=(await page.locator('#chordRail button.now em.link').textContent()).trim()
   assert.match(badgeText,/七音解决/,'当前卡片应显示进入该和弦的连接徽章：'+badgeText)
   const hintText=(await page.locator('#chordRail button.now em.hint').textContent()).trim()
   assert.match(hintText,/^接下来 · /,'卡片应提示下一小节的乐理变化：'+hintText)
   assert.doesNotMatch(hintText,/G♯7|G7/,'「接下来」提示不应剧透下一小节的和弦名：'+hintText)
   await page.locator('#chordRail button.now em.link.tap').click()
   await page.waitForSelector('#chordInfo[open]')
   const dlgText=(await page.locator('#chordInfo').innerText()).replace(/\s+/g,' ')
   assert.match(dlgText,/七音解决/,'弹窗应写明变化类型：'+dlgText)
   assert.match(dlgText,/D♯m7 → G♯/,'弹窗应写清是什么和弦到什么和弦：'+dlgText)
   assert.match(dlgText,/小七 → 大三/,'弹窗应标出和弦类型变化：'+dlgText)
   assert.match(dlgText,/七音 4级→3级（C♯ → B♯）/,'弹窗应写清是什么音到什么音：'+dlgText)
   assert.match(dlgText,/紧张|解除|解决/,'弹窗应有情绪/乐理解释：'+dlgText)
   await page.click('#chordInfo .ciClose')
   assert.equal(await page.locator('#chordInfo').evaluate(el=>el.open),false,'点关闭应收起弹窗')
   await page.locator('#chordRail button.now em.hint.tap').click()
   await page.waitForSelector('#chordInfo[open]')
   const nextDlg=(await page.locator('#chordInfo').innerText()).replace(/\s+/g,' ')
   assert.match(nextDlg,/下一小节/,'「接下来」弹窗应标注是下一小节：'+nextDlg)
   assert.match(nextDlg,/同根换色/,'「接下来」弹窗应解释下一小节的乐理变化：'+nextDlg)
   await page.keyboard.press('Escape')
   assert.equal(await page.locator('#chordInfo').evaluate(el=>el.open),false,'Esc 应收起弹窗')
   // 解决点：被解决和弦出现时，内音行给出解决过程（谱面实音），琴键层拿到参与解决的键。
   const toneNow=await page.textContent('#chordTones')
   assert.match(toneNow,/解决/,'被解决和弦出现时内音行应显示解决段：'+toneNow)
   assert.match(toneNow,/七音 4级→3级（C♯ → B♯）/,'解决段应写明是什么音到什么音：'+toneNow)
   const resKeys=await page.evaluate(()=>window.__fretResolveKeys||[])
   assert(resKeys.length>=2,'解决键位应暴露给琴键层：'+JSON.stringify(resKeys))
   await page.locator('#chordRail .next').click()
   const second=await verify(id)
   assert.equal(second.bar,17)
   assert.equal(second.name,'G♯7')
   assert(second.progress<.15,'点击第二格应从该和弦起点播放：'+second.progress)
   assert.match(await page.textContent('#rangeText'),/循环 第 17 小节 · G♯7 和弦/)
   assert.match((await page.locator('#chordRail button.now em.link').textContent()).trim(),/同根换色/,'同根大小/七和弦变化应显示同根换色徽章')
   // Explicit toolbar button toggles the current chord loop off.
   await page.click('#loopChord')
   assert.equal(await page.locator('#loopChord').getAttribute('aria-pressed'),'false')
   await page.click('#clear')
   await page.click('#play')
   await page.click('#cKey')
   assert.equal((await verify(id+' in C')).name,'F7')
   await page.click('#homeKey')
   await page.click('#play')
   await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>58.55)
   await page.click('#play')
   assert((await verify(id+' playing')).progress>0)
  }
  if(id==='kaiyu'){
   for(const width of [1440,820,390,320]){
    await page.setViewportSize({width,height:950})
    await seek(91.2)
    await verify('four changes '+width)
    await seek(52.0)
    await verify('altered harmony '+width)
   }
   await page.setViewportSize({width:1440,height:950})
   await seek(.54)
   await page.locator('#chordRail').scrollIntoViewIfNeeded()
   const box=await page.locator('#chordRail').boundingBox()
   await page.mouse.move(box.x+box.width*.1,box.y+32)
   await page.mouse.down()
   await page.mouse.move(box.x+box.width*.88,box.y+32,{steps:7})
   await page.mouse.up()
   assert.match(await page.textContent('#rangeText'),/循环 第 1–2 小节/)
   assert.equal(await page.locator('#chordRail .picked').count(),4)
   await page.click('#play')
   await page.click('#clear')
  }
  console.log(id,'four-position rail OK')
 }
 for(const [id,chart] of [['red',require('./lead.json')],['hotel',require('./hotel-video.json')],['hotel&version=studio',require('./hotel-review.json')]]){
  await page.goto(site+'?song='+id)
  await page.waitForSelector('#progression .on')
  const times=chart.starts||chart.changes.map(c=>c[0])
  const positions=await page.evaluate(({times,duration})=>{
   const seek=document.querySelector('#seek')
   return times.map((t,i)=>{
    seek.value=(t+(times[i+1]??duration))/2
    seek.dispatchEvent(new Event('input'))
    const cells=[...document.querySelectorAll('#progression button')]
    const now=cells.findIndex(c=>c.classList.contains('on'))
    return {starts:cells.map(c=>+c.dataset.at),now,progress:parseFloat(cells[now]?.style.getPropertyValue('--played')),time:+seek.value}
   })
  },{times,duration:chart.duration})
  for(const [i,pos] of positions.entries()){
   // Red Swan has an introductory label ending before the first playable note.
   if(id==='red'&&!i)continue
   assert(pos.now>=0,id+' missing highlight '+i)
   assert.equal(pos.starts.length,4)
   assert.deepEqual(pos.starts,times.slice(i-pos.now,i-pos.now+4))
   assert(Math.abs(pos.progress-50)<.15,id+' '+i+' '+JSON.stringify(pos))
  }
  console.log(id,'guitar chord rail OK')
 }
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:950}})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await check(page)
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
