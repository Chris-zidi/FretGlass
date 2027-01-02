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
  progress:Number(btn.querySelector('i').style.transform.match(/\(([\d.]+)\)/)?.[1]||0),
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
     const frac=parseFloat(buttons[active].querySelector('i').style.transform.split('(')[1])
     if(!(Math.abs(frac-.5)<.005))return {item,frac}
    }
   },{expected,duration})
   assert(!error,id+' '+JSON.stringify(error))
  }
  if(id==='sweet-memories'){
   await seek(1)
   const openLink=(await page.locator('#chordLink').innerText()).replace(/\s+/g,' ')
   assert.match(openLink,/起始和弦/,'首和弦应标注为起始和弦：'+openLink)
   assert.equal(await page.locator('#chordLink .ctType').count(),1,'起始和弦应给出和弦类型')
   await seek(54.2)
   const cur=await verify(id)
   assert.equal(cur.bar,16)
   assert.equal(cur.name,'D♯m7')
   assert(Math.abs(cur.progress-(54.2-52.699)/(56.179-52.699))<.001)
   // Every sounding chord cell lists its own chord tones inside the pretty card.
   const toneCells=await page.locator('#chordRail button').evaluateAll(bs=>bs.map(b=>b.children[3].textContent))
   assert(toneCells.every(t=>t.trim()),'和弦卡片缺少内音：'+JSON.stringify(toneCells))
   assert.match(toneCells[2],/G♯|A♭/,'G♯ 和弦内音应含根音：'+toneCells[2])
   await page.locator('#chordRail .next').click()
   const next=await verify(id)
   assert.equal(next.at,56.179)
   assert.equal(next.name,'G♯')
   assert.match(await page.textContent('#rangeText'),/循环 第 17 小节 · G♯ 和弦/)
   assert.match(await page.textContent('#play'),/暂停/)
   assert.equal(await page.locator('#chordRail .picked').count(),2,'同小节的两个和弦格都应标为循环区')
   const toneLine=await page.textContent('#chordTones')
   assert.match(toneLine,/当前 G♯ 和弦内音/,'和弦内音清单未跟随当前和弦：'+toneLine)
   assert.match(toneLine,/G♯|A♭/,'内音清单带音名：'+toneLine)
   assert.equal(await page.locator('#loopChord').getAttribute('aria-pressed'),'true','循环当前和弦按钮应处于按下态')
   const linkLine=(await page.locator('#chordLink').innerText()).replace(/\s+/g,' ')
   assert.equal(await page.locator('#chordLink').isVisible(),true,'和弦连接行应可见')
   assert.match(linkLine,/连接 D♯m7 → G♯/,'连接行应写清上一个和弦与当前和弦：'+linkLine)
   assert.match(linkLine,/七音解决/,'D♯m7→G♯ 应识别出七音解决：'+linkLine)
   assert.match(linkLine,/小七 → 大三/,'连接行应标出和弦类型变化：'+linkLine)
   assert.match(linkLine,/七音 C♯→B♯（下行半音）/,'七音应作为重点连接音标出：'+linkLine)
   assert.equal(await page.locator('#chordLink .linkBadge.resolve').count(),1,'解决徽章应有 .resolve 强调类')
   assert.equal(await page.locator('#chordLink .linkMove.role-seventh').count(),1,'七音连接应带 role-seventh 类')
   await page.locator('#chordRail .next').click()
   const second=await verify(id)
   assert.equal(second.bar,17)
   assert.equal(second.name,'G♯7')
   assert(second.progress<.15,'点击第二格应从该和弦起点播放：'+second.progress)
   assert.match(await page.textContent('#rangeText'),/循环 第 17 小节 · G♯7 和弦/)
   assert.match((await page.locator('#chordLink').innerText()).replace(/\s+/g,' '),/连接 G♯ → G♯7/,'同根和弦连接也要标注')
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
