// 曲目赏析、双音音程标注与 MIDI 学习模式。

// ---------- 音程与基础命名 ----------
const intervalBase=['纯一度','小二度','大二度','小三度','大三度','纯四度','增四度','纯五度','小六度','大六度','小七度','大七度']
const intervalCompound=['纯八度','小九度','大九度','小十度','大十度','纯十一度','增十一度','纯十二度','小十三度','大十三度','小十四度','大十四度','纯十五度']
function intervalInfo(semi){
 semi=Math.abs(Math.round(semi))
 let name
 if(semi<=11)name=intervalBase[semi]
 else if(semi<=24)name=intervalCompound[semi-12]
 else name='复八度 ×'+Math.floor(semi/12)
 return {name,degree:name.replace(/^(大|小|纯|增|减)/,''),semitones:semi}
}
function noteLabel(n){const m=typeof n==='number'?n:n.m;return flat[m%12]+(Math.floor(m/12)-1)}
function handLabel(h){return h?'右手':'左手'}
function intervalExplainer(degree){
 if(/三度/.test(degree))return '三度是两个音相隔三度：大三度相距 4 个半音，小三度相距 3 个半音。三度双音最常用，听起来饱满、像一条加厚的旋律。'
 if(/六度/.test(degree))return '六度双音比三度更宽（大六度 9 个半音、小六度 8 个半音），既饱满又有开阔感，常放在旋律的高声部。'
 if(/四度|五度/.test(degree))return '纯四度（5 个半音）与纯五度（7 个半音）听感空灵、稳固；连续的纯四度像平行和声，纯五度则显得厚实。'
 if(/八度|十五度|九度|十度|十一度|十二度|十三度|十四度/.test(degree))return '八度或复音程（超过八度）让旋律更有厚度和力量，弹奏时要注意两个音同时落键、音量平衡。'
 if(/二度|七度/.test(degree))return '二度、七度音程张力较强，常作为经过音或色彩音出现，使用时注意解决到更稳定的音程。'
 return '音程是两个音之间的距离，用“度”来表示；同时按下的两个音叫双音。'
}

// ---------- 全曲赏析 ----------
function renderAppreciation(){
 const box=ui.appreciation
 if(!box)return
 const wrap=ui.apprCards
 if(!piano||!barOrder.length||!frames.length){box.hidden=true;return}
 const attacks=frames.filter(f=>f.hit.length)
 if(!attacks.length){box.hidden=true;return}
 box.hidden=false
 const totalNotes=attacks.reduce((a,f)=>a+f.hit.length,0)
 const barsN=barOrder.length
 // 双音（同一只手同时按下两个音）
 const dyads=[]
 for(const f of attacks){
  for(const h of [1,0]){
   const g=f.hit.filter(n=>n.h===h).sort((a,b)=>a.m-b.m)
   if(g.length===2){
    const info=intervalInfo(g[1].m-g[0].m)
    dyads.push({bar:f.bar,at:f.at,hand:h,a:g[0],b:g[1],...info})
   }
  }
 }
 const dyadGroups=new Map()
 for(const d of dyads){
  if(!dyadGroups.has(d.name))dyadGroups.set(d.name,{name:d.name,degree:d.degree,semitones:d.semitones,count:0,bars:[],sample:d})
  const g=dyadGroups.get(d.name);g.count++
  if(!g.bars.includes(d.bar))g.bars.push(d.bar)
 }
 const dyadList=[...dyadGroups.values()].sort((a,b)=>b.count-a.count)
 const handCounts=[dyads.filter(d=>d.hand===0).length,dyads.filter(d=>d.hand===1).length]
 // 柱式多音 / 和弦
 const chordHits=new Map(),chordEvents=[]
 for(const f of attacks){
  const pcs=[...new Set(f.hit.map(n=>n.m%12))]
  if(pcs.length<3)continue
  let found=null
  for(const [suffix,type,steps] of chordTypes){
   for(let r=0;r<12&&!found;r++){
    const set=steps.map(x=>(r+x)%12)
    if(set.length===pcs.length&&set.every(x=>pcs.includes(x)))found={name:flat[r]+suffix,type,root:r}
   }
   if(found)break
  }
  if(found){
   const e={bar:f.bar,at:f.at,...found}
   chordEvents.push(e)
   if(!chordHits.has(found.name))chordHits.set(found.name,{name:found.name,type:found.type,count:0,bars:[]})
   const c=chordHits.get(found.name);c.count++;if(!c.bars.includes(f.bar))c.bars.push(f.bar)
  }
 }
 const chordList=[...chordHits.values()].sort((a,b)=>b.count-a.count)
 // 小节和声标记
 const barChords=new Map()
 for(const b of barOrder)if(b.degree){
  if(!barChords.has(b.name))barChords.set(b.name,{name:b.name,degree:b.degree,count:0,bars:[]})
  const c=barChords.get(b.name);c.count++;if(!c.bars.includes(b.bar))c.bars.push(b.bar)
 }
 const barChordList=[...barChords.values()].sort((a,b)=>b.count-a.count)
 // 和声进行
 const seq=barOrder.map(b=>b.degree)
 const pairs=new Map()
 for(let i=0;i+1<seq.length;i++){
  if(!seq[i]||!seq[i+1])continue
  const k=seq[i]+' → '+seq[i+1]
  if(!pairs.has(k))pairs.set(k,{name:k,count:0,bars:[]})
  const p=pairs.get(k);p.count++;p.bars.push(barOrder[i+1].bar)
 }
 const pairList=[...pairs.values()].sort((a,b)=>b.count-a.count)
 const cadences=[]
 for(let i=1;i<barOrder.length;i++){
  const prev=barOrder[i-1],cur=barOrder[i]
  if(['V','V7'].includes(prev.degree)&&['I','Imaj7'].includes(cur.degree))cadences.push(cur.bar)
 }
 const borrowed=[]
 for(const b of barOrder)if(b.degree&&/^(♭|iv|i$|iɪ|iii|vi)/.test(b.degree))borrowed.push({bar:b.bar,name:b.name,degree:b.degree})
 // 旋律与跳进（取每帧最高音）
 const melody=[]
 for(const f of attacks){
  const right=f.hit.filter(n=>n.h===1)
  const top=(right.length?right:f.hit).reduce((a,b)=>a.m>=b.m?a:b)
  melody.push({m:top.m,bar:f.bar})
 }
 const motion={repeat:0,step:0,third:0,leap:0,big:0}
 let direction=0,turns=0,up=0,down=0
 for(let i=1;i<melody.length;i++){
  const d=melody[i].m-melody[i-1].m,a=Math.abs(d)
  if(d===0)motion.repeat++
  else if(a<=2)motion.step++
  else if(a<=4)motion.third++
  else if(a<=7)motion.leap++
  else motion.big++
  if(d){const dir=Math.sign(d);if(direction&&dir!==direction)turns++;direction=dir;if(d>0)up++;else down++}
 }
 const allHit=attacks.flatMap(f=>f.hit)
 const lo=allHit.reduce((a,n)=>n.m<a.m?n:a),hi=allHit.reduce((a,n)=>n.m>a.m?n:a)
 const handRange=[0,1].map(h=>{
  const ns=allHit.filter(n=>n.h===h);if(!ns.length)return null
  return {h,lo:ns.reduce((a,n)=>n.m<a.m?n:a),hi:ns.reduce((a,n)=>n.m>a.m?n:a)}
 })
 // 重复与变化重复
 const exact=new Map(),pattern=new Map()
 for(const b of barOrder){
  const fs=b.frames.filter(f=>f.hit.length)
  if(!fs.length)continue
  const esig=fs.map(f=>f.hit.map(n=>n.m).sort((a,b)=>a-b).join('+')).join('|')
  if(!exact.has(esig))exact.set(esig,[])
  exact.get(esig).push(b.bar)
  const psig=fs.map(f=>f.hit.length+':'+f.hit.map(n=>n.h).sort().join('')).join('|')
  if(!pattern.has(psig))pattern.set(psig,[])
  pattern.get(psig).push(b.bar)
 }
 const repeats=[...exact.values()].filter(v=>v.length>1).sort((a,b)=>b.length-a.length)
 const variations=[...pattern.values()].filter(v=>v.length>1).sort((a,b)=>b.length-a.length).slice(0,3)
 const dur=end/60
 const barBtn=(bars,limit=8)=>{
  const uniq=[...new Set(bars)].slice(0,limit)
  return uniq.map(b=>`<button type="button" class="apprJump" data-bar="${b}" title="跳到第 ${b} 小节">第 ${b} 小节</button>`).join('')+(new Set(bars).size>limit?`<span class="apprMore">等 ${new Set(bars).size} 处</span>`:'')
 }
 const card=(title,tag,body,examples)=>{
  const ex=examples?`<div class="apprEx"><span>去听：</span>${barBtn(examples)}</div>`:''
  return `<article class="apprCard"><h3>${title}${tag?`<em>${tag}</em>`:''}</h3>${body}${ex}</article>`
 }
 // 头部摘要
 ui.apprLead.textContent=`《${ui.song.textContent||'当前曲目'}》· 1 = ${flat[tonic()]}${inC?'（C 调练习）':''}　·　${barsN} 小节　·　${totalNotes} 个音　·　约 ${Math.floor(dur)} 分 ${String(Math.round((dur%1)*60)).padStart(2,'0')} 秒`
 // 卡片内容
 const cards=[]
 cards.push(card('调性与双手音域','整体',`<p>本曲按 <b>1 = ${flat[tonic()]}</b> 记谱。音域从最低的 <b>${noteLabel(lo)}</b>（第 ${lo.bar} 小节）到最高的 <b>${noteLabel(hi)}</b>（第 ${hi.bar} 小节）。${handRange.map(r=>r?`${handLabel(r.h)}覆盖 ${noteLabel(r.lo)} – ${noteLabel(r.hi)}`:'').filter(Boolean).join('，')}。</p><p>先听清左手低音与右手旋律之间的距离，再练习双手同时落键。</p>`))
 // 双音卡
 if(dyads.length){
  const tags=dyadList.map(g=>`<span class="apprTag" title="${g.semitones} 个半音"><b>${g.name}</b>×${g.count}</span>`).join('')
  const detail=dyadList.slice(0,5).map(g=>`<li><b>${g.name}</b>（${g.degree}，${g.semitones} 个半音）共 <b>${g.count}</b> 处，例如第 ${g.bars.slice(0,6).join('、')} 小节${g.bars.length>6?' 等':''}。<br><small>${intervalExplainer(g.degree)}</small></li>`).join('')
  cards.push(card('双音与音程',`${dyads.length} 处`, `<p>同一只手同时按下两个音叫<b>双音</b>。本曲共 <b>${dyads.length}</b> 处双音：右手 ${handCounts[1]} 处，左手 ${handCounts[0]} 处。</p><div class="apprTags">${tags}</div><ul class="apprNotes">${detail}</ul>`, dyadList.flatMap(g=>g.bars)))
 }else{
  cards.push(card('双音与音程','0 处',`<p>本曲以单音旋律为主，没有检测到同一只手同时按下两个音的双音。可以尝试在长音上加三度或六度：例如在旋律音下方加一个三度音，会让声音更饱满。三度相距 3–4 个半音，六度相距 8–9 个半音。</p>`))
 }
 // 和弦卡
 const chordSummary=barChordList.slice(0,6).map(c=>`<span class="apprTag"><b>${c.degree||''}</b> ${c.name}×${c.count}</span>`).join('')
 const chordDetail=chordList.slice(0,5).map(c=>`<li><b>${c.name}</b>（${c.type}）同时落键 <b>${c.count}</b> 次，例如第 ${c.bars.slice(0,6).join('、')} 小节${c.bars.length>6?' 等':''}。</li>`).join('')
 cards.push(card('多音与和弦',`${chordEvents.length} 次柱式`, `<p>三个或更多不同音高同时按下构成<b>和弦</b>。判断和弦时先找根音，再看三音、五音：三音决定大调明亮或小调柔和，七音会增加紧张感。</p>${barChordList.length?`<div class="apprTags">${chordSummary}</div>`:''}${chordDetail?`<ul class="apprNotes">${chordDetail}</ul>`:`<p>本曲较少出现整块同时按下的柱式和弦，更多是分解音型；练习时可以把同一小节先后出现的和弦音看成一组。</p>`}`, chordList.flatMap(c=>c.bars).concat(barChordList.flatMap(c=>c.bars))))
 // 和声进行卡
 const pairTags=pairList.slice(0,4).map(p=>`<span class="apprTag"><b>${p.name}</b>×${p.count}</span>`).join('')
 const pairText=pairList.slice(0,3).map(p=>`<li>${p.name} 出现 <b>${p.count}</b> 次，如第 ${p.bars.slice(0,5).join('、')} 小节。</li>`).join('')
 cards.push(card('和声进行',cadences.length?`${cadences.length} 次 V→I`:'', `<p>把每小节的和弦串起来就是<b>和声进行</b>。本曲最常出现的连接：</p>${pairList.length?`<div class="apprTags">${pairTags}</div><ul class="apprNotes">${pairText}</ul>`:'<p>本曲和弦变化较稀疏，以旋律为主。</p>'}<p>${cadences.length?`属和弦（V / V7）回到主和弦（I）叫<b>终止</b>，本曲出现 ${cadences.length} 次，如第 ${cadences.slice(0,8).join('、')} 小节，听它带来的“落地感”。`:'本曲没有检测到典型的 V→I 终止，可以留意乐句末尾落在哪个音上。'}${borrowed.length?` 另外有 ${borrowed.length} 小节使用小调借用或色彩和弦（如 ${[...new Set(borrowed.map(b=>b.degree))].slice(0,4).join('、')}）。`:''}</p>`, pairList.slice(0,3).flatMap(p=>p.bars).concat(cadences)))
 // 旋律卡
 const totalSteps=Math.max(1,motion.repeat+motion.step+motion.third+motion.leap+motion.big)
 const pct=n=>Math.round(100*n/totalSteps)+'%'
 cards.push(card('旋律走向与跳进','旋律', `<p>按每拍最高音观察旋律：重复 ${pct(motion.repeat)}，级进 ${pct(motion.step)}，三度进行 ${pct(motion.third)}，四/五度跳进 ${pct(motion.leap)}，六度以上大跳 ${pct(motion.big)}；上行 ${up} 次、下行 ${down} 次，方向折返 ${turns} 次。</p><p><b>级进</b>是相邻音级的移动，听起来连贯；<b>跳进</b>是三度以上的移动，有推进感。本曲${motion.step>motion.leap+motion.big?'以级进为主，旋律流畅，适合练习连续换指。':'跳进较多，注意跳进后下一个音的落点与手指准备。'}</p><p>最高音 ${noteLabel(hi)}（第 ${hi.bar} 小节），最低音 ${noteLabel(lo)}（第 ${lo.bar} 小节）。</p>`))
 // 重复与变化卡
 const repText=repeats.length?`<p>完全重复的乐句/小节：${repeats.slice(0,5).map(g=>g.map(b=>`第 ${b} 小节`).join(' = ')).join('；')}。</p>`:'<p>本曲未检测到完全重复的小节，材料多在做连续变化。</p>'
 const varText=variations.length?`<p>相同节奏型的变化重复（节奏相同、音高不同）：${variations.map(g=>`第 ${g.slice(0,6).join('、')} 小节${g.length>6?' 等 '+g.length+' 处':''}`).join('；')}。这类段落适合对比练习：先弹熟一种，再听另一处改了哪些音。</p>`:''
 cards.push(card('重复、变化与练习方法','乐句', `<p>重复能让听者记住主题，变化重复则在熟悉中加入新意。</p>${repText}${varText}<ul class="apprNotes"><li><b>分手练：</b>先左手低音，再右手旋律，最后合手。</li><li><b>双音练：</b>两指同时落键，听两个音是否一样响；先慢速，再回到原速。</li><li><b>变奏听辨：</b>找出重复小节，对比第二次的力度与装饰变化。</li></ul>`, repeats.flatMap(g=>g)))
 ui.apprCards.innerHTML=cards.join('')
 ui.apprStats.innerHTML=[
  `调性 1 = ${flat[tonic()]}`, `${barsN} 小节`, `${totalNotes} 个音`, `双音 ${dyads.length} 处`, `柱式多音 ${chordEvents.length} 次`, cadences.length?`终止 V→I ${cadences.length} 次`:''
 ].filter(Boolean).map(t=>`<span>${t}</span>`).join('')
}

// ---------- 学习模式（MIDI / 点按琴键） ----------
const learn={on:false,steps:[],pos:0,got:new Set(),mistakes:0,correct:0,skipped:0,finished:false,syncing:false}
let learnTimer=0,midiAccess=null,midiRequested=false
function clearLearnKeys(){
 for(const k of Object.values(keys))if(k.material&&k.material.emissive)k.material.emissive.setHex(0)
}
function paintLearnKeys(f){
 clearLearnKeys()
 if(!learn.on||learn.finished||!f)return
 for(const n of f.hit){
  const k=keys[n.m];if(!k?.material?.emissive)continue
  k.material.emissive.setHex(learn.got.has(n.m)?0x1f8a57:0xb37a16)
  k.material.emissiveIntensity=1
 }
}
function learnAccuracy(){
 const attempts=learn.correct+learn.mistakes
 return attempts?Math.round(100*learn.correct/attempts):100
}
function updateLearnScore(){
 const total=learn.steps.length
 ui.learnProgress.textContent=(learn.finished?'已完成':`第 ${Math.min(learn.pos+1,total)} / ${total} 步`)
 ui.learnScore.textContent=`已过 ${Math.min(learn.pos,total)} / ${total} 步 · 错误 ${learn.mistakes} 次 · 正确率 ${learnAccuracy()}%${learn.skipped?` · 跳过 ${learn.skipped}`:''}`
}
function renderLearnPrompt(f,msg='',tone=''){
 if(!f){ui.learnTarget.textContent='';ui.learnChips.innerHTML='';return}
 const byHand=[1,0].map(h=>({h,ns:f.hit.filter(n=>n.h===h)})).filter(x=>x.ns.length)
 ui.learnTarget.innerHTML=byHand.map(({h,ns})=>`<span class="learnHand ${h?'r':'l'}">${handLabel(h)}</span>${ns.map(n=>`<b>${noteLabel(n)}${n.finger?'<small>'+n.finger+'指</small>':''}</b>`).join('<i>+</i>')}`).join('<em>｜</em>')
 const dy=byHand.flatMap(({h,ns})=>ns.length===2?[`${handLabel(h)}双音：${intervalInfo(Math.abs(ns[0].m-ns[1].m)).name}`]:[])
 if(dy.length)ui.learnTarget.insertAdjacentHTML('beforeend',`<small class="learnInterval">${dy.join(' · ')}</small>`)
 const chips=[]
 for(const h of [1,0]){
  const ns=f.hit.filter(n=>n.h===h).sort((a,b)=>a.m-b.m)
  for(const n of ns)chips.push(`<span class="learnChip ${learn.got.has(n.m)?'ok':''} ${h?'r':'l'}">${handLabel(h)} ${noteLabel(n)}${n.finger?' · '+n.finger+'指':''}${learn.got.has(n.m)?' ✔':''}</span>`)
 }
 ui.learnChips.innerHTML=chips.join('')
 ui.learnFeedback.textContent=msg
 ui.learnFeedback.className=tone
}
function setMidiStatus(text){ui.learnMidi.textContent=text}
function bindMidiInputs(){
 if(!midiAccess)return
 const names=[]
 for(const input of midiAccess.inputs.values()){
  input.onmidimessage=e=>{
   const d=e.data;if(!d||d.length<2)return
   const cmd=d[0]&0xF0
   if(cmd===0x90&&(d[2]??0)>0)learnInput(d[1],d[2])
  }
  names.push(input.name||'MIDI 输入')
 }
 setMidiStatus(names.length?'MIDI 已连接：'+names.join('、'):'未检测到 MIDI 设备，请插好键盘后重新进入学习模式')
}
function ensureMidi(){
 if(midiAccess){bindMidiInputs();return}
 if(midiRequested)return
 midiRequested=true
 if(!navigator.requestMIDIAccess){midiRequested=false;setMidiStatus('此浏览器不支持 Web MIDI：可点按画面琴键作答，或改用电脑 Chrome / Edge');return}
 setMidiStatus('正在请求 MIDI 权限…')
 navigator.requestMIDIAccess({sysex:false}).then(access=>{
  midiAccess=access
  bindMidiInputs()
  access.onstatechange=()=>bindMidiInputs()
 },err=>{
  midiRequested=false
  const denied=err?.name==='NotAllowedError'||err?.name==='SecurityError'
  setMidiStatus(denied?'未获得 MIDI 权限：请在浏览器地址栏的站点设置里允许 MIDI，然后重新进入学习模式（也可点按画面琴键作答）':'无法读取 MIDI：'+(err?.message||'权限被拒绝')+'（可点按画面琴键作答）')
 })
}
function learnSteps(){return frames.map((f,i)=>f.hit.length?i:-1).filter(i=>i>=0)}
function nearestStep(frameIndex){
 let best=0,dist=Infinity
 for(let i=0;i<learn.steps.length;i++){
  const d=Math.abs(learn.steps[i]-frameIndex)
  if(d<dist){dist=d;best=i}
 }
 return best
}
function learnShowStep(msg='',tone=''){
 if(!learn.on||!piano)return
 if(learn.pos<0)learn.pos=0
 if(learn.pos>=learn.steps.length){learnFinish();return}
 const fi=learn.steps[learn.pos],f=frames[fi]
 learn.got=new Set()
 learn.syncing=true
 jump(f.at)
 learn.syncing=false
 paintLearnKeys(f)
 renderLearnPrompt(f,msg,tone)
 updateLearnScore()
}
function learnFinish(){
 learn.finished=true;learn.pos=learn.steps.length
 clearLearnKeys()
 ui.learnProgress.textContent='已完成'
 ui.learnTarget.innerHTML='<b>🎉 全曲完成</b><small class="learnInterval">可以点“重来”再练一遍</small>'
 ui.learnChips.innerHTML=''
 ui.learnFeedback.textContent=`完成！错误 ${learn.mistakes} 次，正确率 ${learnAccuracy()}%`
 ui.learnFeedback.className='ok'
 updateLearnScore()
}
function learnEnter(){
 if(!piano)return
 learn.steps=learnSteps()
 if(!learn.steps.length)return
 stop()
 learn.on=true;learn.finished=false;learn.mistakes=0;learn.correct=0;learn.skipped=0
 learn.pos=nearestStep(Math.max(0,index))
 document.body.classList.add('learning')
 ui.learnToggle.setAttribute('aria-pressed','true');ui.learnToggle.textContent='退出学习'
 ui.learnPanel.hidden=false
 ensureMidi()
 learnShowStep('按对高亮的音，才会进入下一步', '')
}
function learnExit(){
 clearTimeout(learnTimer)
 learn.on=false;learn.finished=false;learn.syncing=false
 document.body.classList.remove('learning')
 ui.learnPanel.hidden=true
 ui.learnToggle.setAttribute('aria-pressed','false');ui.learnToggle.textContent='学习模式'
 clearLearnKeys()
}
function learnRestart(){
 if(!learn.on)return
 // 完成后从头再来；练习中则从当前小节的第一个音重新开始
 let p=0
 if(!learn.finished){
  const cur=learn.steps[learn.pos]!==undefined?frames[learn.steps[learn.pos]]:null
  const bar=cur?.bar??frames[index]?.bar
  p=learn.steps.findIndex(i=>frames[i].bar===bar)
  if(p<0)p=0
 }
 learn.pos=p;learn.got.clear();learn.finished=false;learn.mistakes=0;learn.correct=0;learn.skipped=0
 learnShowStep('已重来','')
}
function learnSkip(){
 if(!learn.on||learn.finished)return
 learn.skipped++;learn.pos++
 if(learn.pos>=learn.steps.length){learnFinish();return}
 learnShowStep('已跳过本步','warn')
}
function learnNav(dir){
 if(!learn.on||learn.finished)return
 learn.pos=Math.max(0,Math.min(learn.steps.length-1,learn.pos+dir))
 learn.got=new Set()
 learnShowStep('','')
}
function learnInput(midi,velocity=80){
 if(!learn.on||learn.finished)return false
 const fi=learn.steps[learn.pos];if(fi===undefined)return false
 const f=frames[fi],target=f.hit.find(n=>n.m===midi)
 if(!target){
  learn.mistakes++
  renderLearnPrompt(f,`✘ 弹到 ${noteLabel(midi)}，这一步应弹 ${f.hit.map(noteLabel).join(' + ')}`,'bad')
  updateLearnScore()
  return false
 }
 if(learn.got.has(midi))return true
 learn.got.add(midi);learn.correct++
 paintLearnKeys(f)
 const left=f.hit.filter(n=>!learn.got.has(n.m))
 if(left.length){
  renderLearnPrompt(f,`✔ ${noteLabel(midi)} 已按对，继续按 ${left.map(noteLabel).join('、')}`,'ok')
  updateLearnScore()
  return true
 }
 learn.pos++
 if(learn.pos>=learn.steps.length){updateLearnScore();learnFinish();return true}
 learnShowStep('✔ 正确，进入下一步','ok')
 return true
}
function learnSync(){
 if(!learn.on||learn.syncing||!piano||learn.finished)return
 const fi=learn.steps[learn.pos]
 if(fi!==undefined&&index===fi)return
 const np=nearestStep(Math.max(0,index))
 if(np!==learn.pos){learn.pos=np;learnShowStep('','')}
 else if(fi!==undefined&&index!==fi){learnShowStep('','')}
}
function learnOnSetup(){
 if(!learn.on)return
 if(!piano){learnExit();return}
 learn.steps=learnSteps()
 if(!learn.steps.length){learnExit();return}
 learn.finished=false
 learn.pos=nearestStep(Math.max(0,index))
 learnShowStep('','')
}
function learnGo(dir){
 if(!learn.on)return false
 learnNav(dir);return true
}
// 用户手势触发的操作
ui.learnToggle.onclick=()=>{learn.on?learnExit():learnEnter()}
ui.learnExit.onclick=()=>learnExit()
ui.learnRestart.onclick=()=>learnRestart()
ui.learnSkip.onclick=()=>learnSkip()
ui.appreciation?.addEventListener('click',e=>{
 const btn=e.target.closest('.apprJump');if(!btn)return
 const bar=barMap.get(+btn.dataset.bar);if(!bar)return
 jump(bar.at)
})
// 触屏 / 无 MIDI 键盘时的备用输入：直接点按画面中的钢琴键
const learnRay=new T.Raycaster(),learnPointer=new T.Vector2()
if(r?.domElement)r.domElement.addEventListener('pointerdown',e=>{
 if(!learn.on||!piano||learn.finished)return
 const rect=r.domElement.getBoundingClientRect()
 learnPointer.x=((e.clientX-rect.left)/rect.width)*2-1
 learnPointer.y=-((e.clientY-rect.top)/rect.height)*2+1
 learnRay.setFromCamera(learnPointer,cam)
 const hit=learnRay.intersectObjects(Object.values(keys),false)[0]
 if(!hit)return
 const entry=Object.entries(keys).find(([,mesh])=>mesh===hit.object)
 if(entry)learnInput(+entry[0],80)
})
// 桌面调试 / 自动化测试接口
window.__fretLearn=()=>({
 on:learn.on,pos:learn.pos,total:learn.steps.length,finished:learn.finished,
 frame:learn.steps[learn.pos]??null,required:(learn.steps[learn.pos]!==undefined?frames[learn.steps[learn.pos]].hit.map(n=>n.m):[]),
 got:[...learn.got],mistakes:learn.mistakes,correct:learn.correct,skipped:learn.skipped,accuracy:learnAccuracy(),glow:Object.entries(keys).filter(([,k])=>k.material?.emissive?.getHex()).map(([m])=>+m),
 midi:ui.learnMidi.textContent,panelHidden:ui.learnPanel.hidden
})
window.__fretLearnInput=(m,v)=>learnInput(m,v)
window.__fretIntervals=()=>typeof intervalInfo==='function'?[0,1,2,3,4,5,6,7,8,9,10,11,12,14,15,16,17,19,21,24].map(s=>[s,intervalInfo(s).name]):[]
