// 森林小屋 · 实际服务入口、谱面、调性、分轨与分段循环。需要本地录音和 Chrome。
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const BASE=process.env.FRET_URL||'http://127.0.0.1:48631/'

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:1000}})
  p.setDefaultTimeout(7500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{
   if(r.status()>=400&&r.url().includes('/forest/'))errors.push(r.status()+' '+r.url())
  })
  // 直接测播放器接入的音频波形，不能只看进度条或界面模拟电平。
  await p.addInitScript(()=>{
   const create=AudioContext.prototype.createMediaElementSource
   const taps=[]
   AudioContext.prototype.createMediaElementSource=function(audio){
    const source=create.call(this,audio),tap=this.createAnalyser()
    source.connect(tap)
    taps.push({audio,tap,wave:new Float32Array(tap.fftSize)})
    return source
   }
   window.forestAudible=file=>taps.some(({audio,tap,wave})=>{
    if(audio.paused||audio.muted||!audio.currentSrc.endsWith('/'+file))return false
    tap.getFloatTimeDomainData(wave)
    return wave.some(x=>Math.abs(x)>.0005)
   })
   // C 调 mix0 = 数字音：监视振荡器调度与包络（延音到音符时长）
   window.freq=[]
   const ostart=OscillatorNode.prototype.start
   OscillatorNode.prototype.start=function(...args){window.freq.push(this.frequency.value);return ostart.apply(this,args)}
   // 数字音已改采样钢琴：buffer 起音同样计数
   const bstart=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){window.freq.push(this.playbackRate.value);return bstart.apply(this,args)}

  })
  const seek=t=>p.locator('#seek').evaluate((el,t)=>{
   el.value=t;el.dispatchEvent(new Event('input'))
  },t)
  const src=async file=>{
   const actual=await p.evaluate(()=>window.__fretAudio().src)
   assert.equal(actual,file,'音源应为 '+file+'，实际为 '+actual)
  }
  const playClip=async file=>{
   await src(file)
   const start=+await p.inputValue('#seek')
   await p.click('#play')
   await p.waitForFunction(({file,start})=>
    +document.querySelector('#seek').value>start+.25&&window.forestAudible(file),{file,start})
   await p.click('#play')
   await src(file)
  }
  const signature=()=>p.locator('#staff text').evaluateAll(els=>{
   const flats=els.filter(e=>e.textContent==='\ue260'&&+e.getAttribute('x')<85)
   return [flats.filter(e=>+e.getAttribute('y')<210).length,flats.filter(e=>+e.getAttribute('y')>=210).length]
  })
  const chords=()=>p.locator('#bars button').evaluateAll(bs=>bs.map(b=>[
   +b.dataset.bar,b.querySelector('strong').textContent.replaceAll('♭','b'),
   b.querySelector('.numericDegree').textContent
  ]))
  const pitches=()=>p.locator('#staff .movableDegree').evaluateAll(els=>els.map(x=>+x.dataset.midi).sort((a,b)=>a-b))
  const forest='.local-work/forest/',hands='hands/forest/'
  await p.goto(BASE+'?song=forest')
  await p.waitForSelector('#forestTools')
  await p.reload()
  await p.waitForSelector('#forestTools')
  assert.equal(await p.locator('#barFrom option').count(),68)
  assert.equal(await p.locator('#forestPart option').count(),10)
  assert.equal(await p.textContent('#keyName'),'1 = D♭')
  assert.deepEqual(await signature(),[5,5],'两个谱表各五个降号')
  assert.equal(await p.locator('#mix').evaluate(el=>el.selectedIndex),0)
  await seek(9.7)
  assert.deepEqual(await chords(),[[5,'Db','1级'],[6,'Ebm','2级']])
  const original=await pitches()
  assert(original.length>0,'第 5、6 小节首调音符不可为空')
  const beat=await p.textContent('#forestBeat')
  assert(beat.trim()&&(await p.textContent('#forestHint')).trim(),'拍点和练习提示')
  await playClip(forest+'piano.mp3')
  await p.selectOption('#mix',{index:2})
  await playClip(forest+'backing.mp3')
  await p.click('#cKey')
  assert.match(await p.textContent('#keyName'),/^1 = C.*降\s*1\s*个半音/)
  assert.deepEqual(await signature(),[0,0])
  await seek(9.7)
  assert.deepEqual(await chords(),[[5,'C','1级'],[6,'Dm','2级']])
  assert.deepEqual(await pitches(),original.map(n=>n-1),'谱面应逐音下降半音')
  await seek(101.045)
  assert.match(await p.textContent('#forestHint'),/B3/,'转调过中央 C 要换八度')
  await seek(9.7)
  await playClip(forest+'backing-c.mp3')
  // C 调 mix0 现在是数字音；C 调录音移到 mix 第 4 项
  // C 调 mix0 = 数字音（振荡器直接调度，不再默认换 C 调录音）
  await p.selectOption('#mix',{index:0})
  await p.click('#play')
  await p.waitForFunction(()=>window.freq.length>5,null,{timeout:4000})
  await p.click('#play')
  // C 调录音保留为 mix 第 4 项
  await p.selectOption('#mix',{index:3})
  await playClip(forest+'piano-c.mp3')
  await p.click('#listenHands [data-hand="0"]')
  await playClip(hands+'left-clean-c.mp3')
  await p.click('#listenHands [data-hand="1"]')
  await playClip(hands+'right-clean-c.mp3')
  await p.click('#homeKey')
  await src(hands+'right-clean.mp3')
  await p.click('#listenHands [data-hand="both"]')
  await src(forest+'piano.mp3')

  await p.selectOption('#forestPart',{index:0})
  await p.selectOption('#forestPart',{index:1})
  assert(Math.abs(+await p.inputValue('#seek')-9.264)<.3,'主歌应定位第 5 小节')
  await p.click('#forestLoop')
  assert.equal(await p.inputValue('#barFrom'),'5')
  assert.equal(await p.inputValue('#barTo'),'12')
  assert.match(await p.textContent('#rangeText'),/5–12/)
  await p.waitForFunction(()=>window.forestAudible('.local-work/forest/piano.mp3'))
  // 跳到循环结束前，实测越过段尾时能回到段首。
  const end=Number((await p.textContent('#b')).split(' ').at(-1))
  assert(end>26&&end<28,'第 13 小节起点')
  await seek(end-.2)
  await p.waitForFunction(()=>Math.abs(+document.querySelector('#seek').value-9.264)<.7)
  await p.click('#play')
  await p.screenshot({path:'.local-work/forest-check.png'})
  await p.selectOption('#mix',{index:2})
  await p.click('#love')
  await p.waitForFunction(()=>document.querySelector('#keyName').textContent==='1 = B♭')
  assert.equal(await p.isVisible('#forestTools'),false)
  assert.equal(await p.locator('#mix').evaluate(el=>el.selectedIndex),0)
  assert.equal(await p.locator('#mix option').nth(2).evaluate(el=>el.hidden),true)
  assert.doesNotMatch(await p.textContent('#rangeText'),/5–12/)
  await p.click('#forestSong')
  await p.waitForSelector('#forestTools')
  assert.equal(await p.textContent('#keyName'),'1 = D♭')
  await src(forest+'piano.mp3')
  assert.deepEqual(errors,[])
  console.log('forestcheck ok: 68 bars / 10 sections / D♭→C / original + backing + left/right waveforms / section loop / song switch')
 }finally{await browser.close()}
})()
