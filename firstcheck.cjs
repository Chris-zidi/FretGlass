// First Love 弹唱可视化回归：?song=first 入口、1222 原始亮键、1221 练习音 / 94 小节、视频和弦与级数、转调 F#→G、
// 双语歌词、原调/C 调（+6 → +5）音频与谱面、分手试听（含分段移调分轨）、切回 Small Happiness。
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const notes=require('./first.json'),chords=require('./first-chords.json'),lyrics=require('./first-lyrics.json')
const BASE=process.env.FRET_URL||'http://127.0.0.1:48631/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1440,height:1000}})
  p.setDefaultTimeout(6000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(BASE+'?song=first')
  await p.waitForFunction(()=>window.__fretFirst?.().first)
  const info=()=>p.evaluate(()=>window.__fretFirst())
  const audio=()=>p.evaluate(()=>window.__fretAudio())
  const seek=async t=>{await p.locator('#seek').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},t);await p.waitForTimeout(90)}
  const bars=()=>p.locator('#bars button').evaluateAll(bs=>bs.map(b=>[b.querySelector('strong').textContent,b.querySelector('.numericDegree').textContent,b.querySelector('span').textContent.trim()]))

  const signature=()=>p.evaluate(()=>[1,0].map(h=>[...document.querySelectorAll('#staff .firstSignature[data-hand="'+h+'"] text')].map(el=>[el.textContent,Number(el.getAttribute('y'))])))
  const signatureYs=async expected=>assert.deepEqual(await signature(),expected.map(ys=>ys.map(y=>['\ue262',y])))
  const playedYs=()=>p.locator('#staff .touches circle').evaluateAll(els=>els.map(e=>Number(e.getAttribute('cy'))).sort((a,b)=>a-b))

  // 1. 数据与首屏
  let s=await info()
  assert.equal(s.first,true)
  assert.equal(notes.length,1222,'original video')
  assert.equal(s.notes,1221,'practice omits one doubled low C#')
  const current=await p.evaluate(times=>{
   const slider=document.querySelector('#seek')
   return times.map(t=>{
    slider.value=t+.01
    slider.dispatchEvent(new Event('input'))
    const {contacts}=window.__fretFirst()
    return [0,1].map(h=>contacts.filter(n=>n[1]===h).map(n=>n[0]).sort((a,b)=>a-b))
   })
  },[...new Set(notes.map(n=>n.t))])
  const times=[...new Set(notes.map(n=>n.t))]
  assert.equal(current.length,577)
  for(const [i,[l,r]] of current.entries()){
   for(const side of [l,r])assert(side.length<=5&&(!side.length||side.at(-1)-side[0]<=12),'span at '+times[i])
   assert(Math.max(...l)<Math.min(...r),'crossing at '+times[i])
  }
  assert.deepEqual(current[times.indexOf(104.533)],[[61],[68,75]])
  assert.deepEqual(current[times.indexOf(192.511)],[[37,49],[59,63,66]])
  await seek(0)
  assert.equal(s.bars,94,'小节数');assert.equal(s.end,263.018,'播放终点到曲末')
  assert.deepEqual(s.keys,['0:6','195.177:7'],'F#→G 调性分段')
  assert.equal(s.videoChords,94,'每小节都采用视频和弦标注')
  assert.equal(s.homeKey,'原调 · F♯ → G')
  assert.equal(await p.textContent('#song'),'First Love · 宇多田ヒカル')
  assert.equal(s.keyText,'1 = F♯')
  assert.equal(chords.keys.length,2);assert.equal(lyrics.length,32)
  assert.deepEqual(await bars(),[['F#','1级','· I'],['C#add9/E#','5级','· Vadd9']])
  assert.match(await p.textContent('#barTheory'),/第 1 小节.*F#.*I.*视频和弦/)
  const boxes=await p.evaluate(()=>window.__fretChordBoxes().map(x=>x.chord))
  assert(boxes.length>0&&boxes.every(c=>['F#','C#add9/E#','F#sus4'].includes(c)),'和弦框使用视频和弦名: '+boxes)
  assert.equal((await audio()).src,'.local-work/first/piano.mp3')
  await seek(3.23)
  await signatureYs([[150,165,145,160,175,155],[247,262,242,257,272,252]])
  assert.deepEqual(await playedYs(),[130,135,192,212],'拆手后 F♯4/C♯5 在低音谱表、B5/C♯6 在高音谱表，指示环应落在 F、C、B、C 谱位上')
  assert((await p.locator('.fixedPitch title').allTextContents()).includes('E♯4'),'F♯大调的第 7 级写作 E♯')
  await seek(6.0);assert.match(await p.textContent('#barTheory'),/第 2 小节.*C#add9\/E#.*Vadd9.*视频和弦/)

  // 2. 转调：第 73 小节起 G 大调，级数按新调重算，键名改为升号写法
  // The held C♯3 must not cross a newly struck left-hand B3.
  await seek(193.51)
  assert.equal(require('./first.json').find(n=>n.t===193.51&&n.m===59)?.h,1,'第72小节 B3 接在右手 A♯3 之后')
  await seek(195.176);assert.equal((await info()).key,'F♯')
  await seek(195.177);assert.equal((await info()).key,'G')
  await signatureYs([[150],[247]])
  await seek(200)
  s=await info();assert.equal(s.key,'G');assert.equal(s.keyText,'1 = G')
  assert.deepEqual(await bars(),[['Gadd9','1级','· Iadd9'],['D/F#','5级','· V']])
  const namesG=await p.locator('.fixedPitch').evaluateAll(gs=>gs.map(g=>g.getAttribute('data-midi')+' '+g.querySelector('title').textContent))
  assert(namesG.some(x=>x.includes('F♯')),'G 大调段音名用升号: '+namesG.join(','))
  assert(namesG.every(x=>!x.includes('♭')),'G 大调段不出现降号音名: '+namesG.join(','))
  // 第 84 小节（4 个快速经过和弦）归到视频里占时最长的 D
  await seek(225.0)
  assert.equal(await p.locator('#bars .now strong').textContent(),'D')
  assert.match(await p.textContent('#barTheory'),/第 84 小节.*D.*V.*视频和弦/)
  // 末小节仍为 G
  await seek(254.5)
  assert.equal((await bars())[1][0],'G')

  // 3. 歌词：前奏/间奏提示、逐句双语
  assert.equal(await p.isVisible('#lyricBar'),true)
  await seek(10);assert.equal(await p.textContent('#lyricJp'),'♪ 前奏');assert.equal(await p.textContent('#lyricCn'),'')
  await seek(27);assert.equal(await p.textContent('#lyricJp'),'最後のキスは');assert.equal(await p.textContent('#lyricCn'),'最后那一吻')
  await seek(196);assert.equal(await p.textContent('#lyricJp'),'You are always gonna be my love');assert.equal(await p.textContent('#lyricCn'),'你永远是我心底的爱')
  await seek(221.6);assert.equal(await p.textContent('#lyricJp'),'Now and forever');assert.equal(await p.textContent('#lyricCn'),'此刻，直到永远')
  await seek(260);assert.equal(await p.textContent('#lyricJp'),'♪ 间奏');assert.equal(await p.getAttribute('#lyricBar','class'),'gap')
  await seek(63);assert.equal(await p.textContent('#lyricJp'),'♪ 间奏')
  assert.equal((await info()).lyricCount,32)

  // 4. C 调练习：F# 段升 6（到 C），G 段升 5（到 C），谱面音符逐音移调、和弦与级数跟随
  await seek(30)
  await p.click('#cKey');await p.waitForTimeout(300)
  s=await info();assert.equal(s.inC,true);assert.equal(s.key,'C');assert.match(s.keyText,/^1 = C/);assert.match(s.keyText,/升\s*6 个半音/)
  assert.equal((await audio()).src,'.local-work/first/piano-c.mp3')
  await seek(3.23)
  await signatureYs([[],[]])
  assert.deepEqual(await bars(),[['C','1级','· I'],['Gadd9/B','5级','· Vadd9']])
  const mids=await p.locator('.movableDegree').evaluateAll(gs=>gs.map(g=>+g.dataset.midi))
  for(const m of [72,79,89])assert(mids.includes(m),'C 调首帧应包含 '+m)
  assert(mids.every(m=>m>=21&&m<=108),'C 调所有音仍在 88 键内')
  const fixedC=await p.locator('.fixedPitch title').allTextContents()
  assert(fixedC.some(x=>/^C[45]$/.test(x))&&fixedC.some(x=>/^G5$/.test(x)),'C 调音名: '+fixedC.join(','))
  await seek(200)
  await signatureYs([[],[]])
  s=await info();assert.equal(s.key,'C');assert.match(s.keyText,/^1 = C/);assert.match(s.keyText,/升\s*5 个半音/)
  assert.deepEqual(await bars(),[['Cadd9','1级','· Iadd9'],['G/B','5级','· V']])
  // 切回原调
  await seek(3.23);await p.click('#homeKey');await p.waitForTimeout(250)
  s=await info();assert.equal(s.inC,false);assert.equal(s.key,'F♯');assert.equal((await audio()).src,'.local-work/first/piano.mp3')
  assert.deepEqual(await bars(),[['F#','1级','· I'],['C#add9/E#','5级','· Vadd9']])

  // 5. 分手试听：first/left|right 分轨（默认强分离）；切 C 调后取分段移调的 -c 分轨
  await seek(30)
  await p.click('#listenHands [data-hand="0"]');await p.waitForTimeout(220)
  assert.equal((await audio()).src,'hands/first/left-clean.mp3')
  assert.match(await p.textContent('#handSource'),/原录音分离 · 左手/)
  await p.selectOption('#isolation','');await p.waitForTimeout(180)
  assert.equal((await audio()).src,'hands/first/left.mp3')
  await p.click('#cKey');await p.waitForTimeout(260)
  assert.equal((await audio()).src,'hands/first/left-c.mp3')
  await p.click('#listenHands [data-hand="1"]');await p.waitForTimeout(200)
  assert.equal((await audio()).src,'hands/first/right-c.mp3')
  assert.match(await p.textContent('#handSource'),/移调 · 原录音分离 · 右手/)
  await p.selectOption('#splitBy','pitch');await p.click('#listenHands [data-hand="1"]');await p.waitForTimeout(200)
  assert.equal((await audio()).src,'hands/first/high-c.mp3')
  assert.match(await p.textContent('#handSource'),/高音/)
  await p.click('#listenHands [data-hand=both]');await p.click('#homeKey');await p.selectOption('#splitBy','hands');await p.waitForTimeout(260)
  s=await info();assert.equal(s.inC,false);assert.equal((await audio()).src,'.local-work/first/piano.mp3')

  // 6. 原声播放推进（0.9 倍速），歌词跟随
  await seek(26.0)
  await p.fill('#speed','0.9')
  await p.click('#play')
  await p.waitForFunction(()=>+document.querySelector('#seek').value>26.25&&document.querySelector('#lyricJp').textContent.includes('最後'),null,{timeout:6000})
  const a=await audio();assert.equal(a.rate,.9);assert.equal(a.pitch,true)
  await p.click('#play')
  await p.screenshot({path:'.local-work/first-check.png'})

  // 7. 切到 Small Happiness 再切回：歌词条隐藏、调性复位、数据重建
  await p.fill('#speed','1')
  await p.click('#love');await p.waitForTimeout(300)
  assert.equal((await info()).first,false)
  assert.equal(await p.isVisible('#lyricBar'),false)
  assert.equal(await p.textContent('#keyName'),'1 = B♭')
  assert.equal(await p.locator('#bars button').count(),2)
  await p.click('#firstSong');await p.waitForTimeout(350)
  s=await info();assert.equal(s.first,true);assert.equal(s.notes,1221);assert.equal(s.inC,false);assert.equal(s.keyText,'1 = F♯')
  assert.equal(await p.isVisible('#lyricBar'),true)
  assert.deepEqual(errors,[])
  console.log('firstcheck ok: 1222 source, 1221 practice, 577 contacts / 94 bars / 94 video chords / 131 chord segments / 32 lyric lines / F#→G / C +6 then +5 / hand stems')
 }finally{await b.close()}
})()
