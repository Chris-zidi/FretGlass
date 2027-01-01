// Hotel California 尾奏。保留 v2 的 285 行基线，单独验证校订版的谱面、指板和实际排入 Web Audio 的声音。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const lead=require('./hotel-lead.json')
const {starts,duration,duet}=require('./hotel-review.json')
const BASE=process.env.FRET_URL||'http://127.0.0.1:48631/'
// 从原生振荡器读频率和时长，防止只隐藏图上的另一个声部却仍然出声。
function captureSynth(){
 const params=new WeakMap(),voices=new WeakMap()
 window.__hotelOsc=[]
 for(const name of ['setValueAtTime','linearRampToValueAtTime']){
  const original=AudioParam.prototype[name]
  AudioParam.prototype[name]=function(value,time){
   if(!params.has(this))params.set(this,[])
   params.get(this).push([time,value])
   return original.apply(this,arguments)
  }
 }
 const {start,stop}=OscillatorNode.prototype
 OscillatorNode.prototype.start=function(time){
  const row={m:Math.round(69+12*Math.log2(this.frequency.value/440)),at:time,curve:params.get(this.detune)||[]}
  voices.set(this,row)
  window.__hotelOsc.push(row)
  return start.apply(this,arguments)
 }
 OscillatorNode.prototype.stop=function(time){
  const row=voices.get(this)
  if(row&&time!=null)row.len=time-row.at
  return stop.apply(this,arguments)
 }
}
function checkPairs(){
 assert.equal(starts.length,33)
 assert.equal(duet.length,214)
 assert(Math.abs(duration-108.2)<.005)
 for(let i=0;i<duet.length;i+=2){
  const a=duet[i],b=duet[i+1]
  assert.deepEqual([a.voice,b.voice],[0,1])
  assert.deepEqual([a.bar,a.t,a.e],[b.bar,b.t,b.e],'双音不同步 '+a.t)
  assert(a.t>=starts[a.bar-1]&&a.t<a.e&&a.e<=(starts[a.bar]??duration),'越过小节线 '+a.t)
  assert(a.m>b.m&&a.s!==b.s,'双声部弦位冲突 '+a.t)
 }
}
;(async()=>{
 checkPairs()
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1440,height:1000}})
  p.setDefaultTimeout(6000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(captureSynth)
  await p.goto(BASE+'?song=hotel&version=studio')
  await p.waitForFunction(()=>window.__fretHotel?.().hotel)
  const info=()=>p.evaluate(()=>window.__fretHotel())
  const seek=sec=>p.locator('#seek').evaluate((el,sec)=>{
   el.value=sec
   el.dispatchEvent(new Event('input'))
   return window.__fretHotel()
  },sec)
  const dots=()=>p.locator('#neck circle[data-fret]').evaluateAll(els=>els.map(el=>[+el.dataset.string,+el.dataset.fret]))
  const chord=async()=> (await p.textContent('#voicing')).trim().replace('♯','#')
  const mix=()=>p.locator('#mix').evaluate(el=>el.selectedIndex)
  // 暂停状态下启动一次，仅读取第一组同时起音，排除播放器提前调度的下一拍。
  const attack=()=>p.locator('#play').evaluate(button=>{
   window.__hotelOsc=[]
   button.click()
   const rows=window.__hotelOsc.filter(o=>o.at===window.__hotelOsc[0].at)
   button.click()
   return rows.sort((a,b)=>b.m-a.m)
  })
  const s=await info()
  assert(s.rows>duet.length,'校订后缺少主奏')
  assert.equal(lead.rows.length,285)
  assert(s.bends>=40,'推弦曲线数量: '+s.bends)
  // v2 奏法覆盖：推弦/揉弦/勾弦/滑弦/和声 双吉他声部
  const kinds={}
  for(const r of lead.rows)if(r.kind)kinds[r.kind]=(kinds[r.kind]||0)+1
  assert(kinds['全音推弦']>=15,'全音推弦: '+(kinds['全音推弦']||0))
  assert(kinds['揉弦']>=5,'揉弦: '+(kinds['揉弦']||0))
  assert(kinds['勾弦']>=38,'勾弦: '+(kinds['勾弦']||0))
  assert(kinds['和声']>=40,'和声声部: '+(kinds['和声']||0))
  // 尾奏主题首小节必须含 e14p10+B12 双音组
  const b25=lead.rows.filter(r=>r.bar===25).map(r=>r.m)
  assert(b25.includes(78)&&b25.includes(74)&&b25.includes(71),'尾奏主题 14p10/12 缺失: '+b25.join(','))
  assert(lead.rows.filter(r=>r.bar===26).some(r=>r.slide&&r.slide.at(-1)[1]===9),'F# 段 e9→e18 滑弦揉弦缺失')
  assert(lead.rows.filter(r=>r.bar===32).some(r=>r.slide&&r.slide.at(-1)[1]===5),'尾奏第 8 小节 e9→e14 滑弦缺失')
  assert.equal(s.end,duration,'播放终点')
  // 四格跟唱，保留第 4 格预告及独立小节时点。
  const prog=await p.locator('#progression button').count()
  assert.equal(prog,4,'和弦条当前页数量')
  assert.deepEqual(await p.locator('#progression button').evaluateAll(rows=>rows.map(el=>+el.dataset.at)),starts.slice(0,4))
  assert.equal(lead.chords.length,33)
  assert.equal(lead.chords[0].name,'Bm');assert.equal(lead.chords[3].name,'E')
  const firstName=await p.locator('#progression button span').first().textContent()
  assert.match(firstName,/Bm|第/)
  // 时间轴显示原曲时间（04:19 起）
  assert.equal((await seek(0)).time,.30)
  assert.match(await p.textContent('#time'),/^4:19/,await p.textContent('#time'))
  assert.equal((await seek(.4)).notes[0].m,61)
  await seek(0)
  // 播放一小段确认谱音合成与音频同步无报错
  await p.click('#play')
  await p.waitForFunction(t=>window.__fretHotel().time>t+.25,starts[0])
  await p.click('#play')
  assert.equal(await mix(),0,'原声播放降级')
  // 弯音居于原弦品，长音中间不应出现第二次起音。
  await p.selectOption('#mix',{index:1})
  const ten=await seek(30.7)
  assert.equal(ten.bar,10)
  assert.equal(await chord(),'F#')
  assert.deepEqual(await dots(),[[3,9]])
  assert.equal(ten.notes[0].m,64)
  assert(ten.notes[0].bend.some(([,v])=>v>=2))
  const bent=await attack()
  assert.equal(bent.length,1)
  assert.equal(bent[0].m,64)
  assert(bent[0].curve[0][1]>180,'中途续播应延续推弦音高')
  const eighteen=await seek(starts[17]+.1)
  assert.equal(eighteen.bar,18)
  assert.deepEqual(eighteen.notes.map(n=>n.m),[70])
  assert.deepEqual(await dots(),[[2,11]])
  assert((await attack())[0].len>2.8,'第 18 小节长音过短')
  assert.deepEqual((await seek(59.1)).notes.map(n=>n.t),[eighteen.notes[0].t],'第 18 小节长音被重新拨响')
  // 第 25 小节选段、两弦同步、单听和声、回到双声部。
  const sections=p.locator('#hotelSections button')
  assert.equal(await sections.count(),4)
  await sections.nth(3).click()
  assert.equal((await info()).time,starts[24])
  assert.equal((await info()).bar,25)
  const [hi,lo]=duet
  const firstPair=await seek(hi.t+.04)
  assert.deepEqual(firstPair.notes.map(n=>[n.voice,n.m,n.t,n.e]),[hi,lo].map(n=>[n.voice,n.m,n.t,n.e]))
  assert.deepEqual(await dots(),[[1,14],[2,15]])
  const pair=await attack()
  assert.deepEqual(pair.map(n=>n.m),[hi.m,lo.m])
  assert(pair.every(n=>Math.abs(n.len-(hi.e-firstPair.time))<.002),'双音时值被截断')
  for(const [selector,voice,n] of [['#hotelHigh',0,hi],['#hotelLow',1,lo]]){
   await p.selectOption('#mix',{index:0})
   assert.equal((await info()).voice,-1)
   await p.click(selector)
   assert.equal(await mix(),1)
   assert.equal((await info()).voice,voice)
   assert.deepEqual(await dots(),[[n.s,n.f]],'指板声部错误 '+selector)
   assert.deepEqual((await attack()).map(o=>o.m),[n.m],'单听串音 '+selector)
  }
  await p.click('#hotelBoth')
  assert.equal((await info()).voice,-1)
  assert.deepEqual(await dots(),[[1,14],[2,15]])
  // 和声与主奏滑到不同落点，核对指板与真实排入 Web Audio 的弯音。
  const slides=duet.filter(n=>n.bar===26&&n.slide)
  assert.equal(slides.length,2)
  await seek(slides[0].t)
  const gliss=await attack()
  assert.deepEqual(gliss.map(o=>o.m),slides.map(n=>n.m))
  for(const [i,n] of slides.entries()){
   const cents=n.slide.at(-1)[1]*100
   assert(gliss[i].curve.some(([,v])=>Math.abs(v-cents)<1),'第 26 小节滑音目标 '+cents)
  }
  await seek(83.95)
  assert.deepEqual(await dots(),[[1,18],[2,19]])
  await p.click('#hotelLow')
  assert.deepEqual(await dots(),[[2,19]])
  const lowSlide=await attack()
  assert.deepEqual(lowSlide.map(o=>o.m),[slides[1].m])
  assert(Math.abs(lowSlide[0].curve[0][1]-800)<16,'和声续播应停留在 19 品')
  // 混音三态：原声 / 谱音对照 / 吉他分轨。离开双声部段也应清除单听。
  await p.selectOption('#mix',{index:2})
  assert.equal((await info()).voice,-1)
  assert.match((await p.evaluate(()=>window.__fretAudio())).src,/hotel-lead\.mp3/)
  await p.click('#hotelLow')
  await p.selectOption('#mix',{index:0})
  assert.equal((await info()).voice,-1)
  assert.match((await p.evaluate(()=>window.__fretAudio())).src,/hotel\.mp3/)
  await p.click('#hotelHigh')
  assert.equal((await seek(starts[23])).voice,-1)
  const thirtyOne=await seek(starts[30]+.05)
  assert.equal(thirtyOne.bar,31)
  assert.equal(await chord(),'Em')
  assert.deepEqual(thirtyOne.notes.map(n=>n.m),[71,67])
  await seek(starts[31]+.05)
  assert.equal(await chord(),'F#')
  // Both audio files must produce real analyser output and keep their
  // own source when looping. A moving clock alone cannot verify this.
  await p.click('#hotelHalf')
  for(const source of [0,2]){
   await sections.nth(3).click()
   await p.selectOption('#mix',{index:source})
   await p.click('#hotelLoop')
   await p.waitForFunction(a=>__fretHotel().time>a+.09&&document.querySelector('#level').value>.015,starts[24])
   const audio=await p.evaluate(()=>__fretAudio())
   assert.equal(audio.rate,.5)
   assert(audio.src.endsWith(source?'hotel-lead.mp3':'hotel.mp3'))
   await seek(starts[25]-.12)
   await p.waitForFunction(a=>__fretHotel().time<a+.9&&__fretHotel().time>a+.05,starts[24])
   assert.equal(await mix(),source)
   await p.click('#play');await p.click('#clear')
  }
  await p.selectOption('#mix',{index:1})
  // 半速循环需要真的跨过 B 点并返回 A，不能只改 A/B 标签。
  await sections.nth(3).click()
  await p.click('#hotelHalf')
  assert.equal(+(await p.inputValue('#speed')),.5)
  await p.click('#hotelLoop')
  assert.deepEqual((await info()).loop,starts.slice(24,26))
  await p.waitForFunction(a=>window.__fretHotel().time>a+.05,starts[24])
  await seek(starts[25]-.12)
  await p.waitForFunction(a=>window.__fretHotel().time<a+1,starts[24])
  assert.equal((await info()).bar,25)
  await p.click('#play')
  await p.click('#normalRate')
  await seek(duration-.15)
  assert.equal((await info()).loop[1],0)
  await p.click('#play')
  await p.waitForFunction(()=>{const s=window.__fretHotel();return s.time===s.end})
  assert.deepEqual((await info()).notes,[])
  assert.match(await p.textContent('#play'),/播放/)
  // 切到 Red Swan 再回来，两首互不污染
  await p.click('#hotelLow')
  await p.click('#red')
  assert.equal((await info()).hotel,false)
  assert(await p.isHidden('#hotelTools'))
  assert.match(await p.textContent('#song'),/Red Swan/)
  await p.click('#hotelSolo')
  await p.selectOption('#hotelEdition','studio')
  assert.equal((await info()).voice,-1)
  assert.equal((await info()).time,.30)
  assert.match(await p.textContent('#song'),/Hotel California/)
  // 回主页不回归
  await p.click('#love')
  assert.equal((await info()).hotel,false)
  assert(await p.isHidden('#hotelTools'))
  assert.doesNotMatch(await p.textContent('#time'),/^4:/)
  assert.match(await p.textContent('#song'),/Small Happiness/)
  await p.click('#play')
  await p.waitForFunction(()=>document.querySelector('#level').value>.01)
  assert.doesNotMatch((await p.evaluate(()=>__fretAudio())).src,/hotel/)
  await p.click('#play')
  assert.deepEqual(errors,[],'无页面错误: '+errors.join(' | '))
  console.log('hotelcheck ok:',lead.rows.length,'v2 /',s.rows,'reviewed /',duet.length/2,'pairs /',starts.length,'bars /',s.bends,'bends / board, audio, loop, reset')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack||e.message);process.exit(1)})
