import lead from './lead.json'
const changes=lead.changes,revised=lead.rows.map(n=>n.t)
const flat='C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ')
const shade='#60e5cf',gold='#ffd375'
const priorEdits=JSON.parse(localStorage.getItem('red-lead-v2')||'{}')
const edits=JSON.parse(localStorage.getItem('red-lead-v3')||'{}')
function retime(){
 parts[0].notes=ui.version.selectedIndex===1?lead.prior.map((n,i)=>({...n,t:priorEdits[i]??n.t})):ui.version.selectedIndex===2?phrases.flatMap((rows,i)=>rows.map(([sec,m])=>{
 const s=m>=79?1:m>=74?2:3
 return {m,t:+(sec-156).toFixed(3),s,f:m-[0,64,59,55][s],bar:i+1}
 })):lead.rows.map((n,i)=>({...n,t:edits[i]??n.t}))
 parts[0].notes.forEach((n,j)=>{
  n.e=parts[0].notes[j+1]?.t??29
  const bend=ui.version.selectedIndex!==2&&bends.get(ui.version.selectedIndex?lead.prior[j].t:revised[j])
  if(bend){n.bend=bend;const delta=Math.round(Math.max(...bend.map(p=>p[1])));n.f-=delta;n.m-=delta}
 })
}
function reloadTiming(){
 const prev=t
 retime();setup();jump(frames.reduce((a,b)=>Math.abs(a.at-prev)<Math.abs(b.at-prev)?a:b).at)
}
ui.version.onchange=reloadTiming
for(const delta of [-.02,.02,0]){
 let btn=document.createElement('button')
 btn.textContent=delta===0?'重置此音':delta<0?'提前 20 ms':'延后 20 ms'
 btn.onclick=()=>{
  if(ui.version.selectedIndex)return
  const at=delta?frames[index].at+delta:revised[index]
  if(at<0||at<=(frames[index-1]?.at??-1)+.045||at>=(frames[index+1]?.at??29)-.045)return
  edits[index]=+at.toFixed(3)
  localStorage.setItem('red-lead-v3',JSON.stringify(edits));reloadTiming()
 }
 ui.adjust.append(btn)
}
// Build the guide from this track only. GP chord labels take priority;
// without labels, mark the attacks of recognised complete triads/sevenths.
let chordPlan=[],planPage=-1
function prepareProgression(){
 planPage=-1
 ui.progression.replaceChildren()
 chordPlan=red?changes.map(([at,root,name])=>({at,name,caption:{3:'V',8:'I',0:'iii',1:'IV'}[root]})):[]
 const markers=parts[+track.value]?.markers
 if(!red&&markers?.length)chordPlan=markers
 else if(!red){
  const labelled=frames.some(f=>f.hit.some(n=>n.label))
  for(const f of frames){
   const written=f.hit.find(n=>n.label)?.label
   const name=labelled?written:identifyChord([...new Set(f.ns.map(n=>n.m%12))])?.[0]
   if(name&&name!==chordPlan.at(-1)?.name)
    chordPlan.push({at:f.at,name,written,caption:'第 '+f.bar+' 小节'+(written?'':' · 推测')})
  }
 }
 ui.progression.hidden=!chordPlan.length
 let j=-1
 for(const f of frames){
  while(chordPlan[j+1]?.at<=f.at)j++
  f.changeIndex=j
 }
}
function showProgression(j){
 if(!chordPlan.length)return
 const page=Math.max(0,Math.floor(j/8))*8
 if(planPage!==page){
  planPage=page
  ui.progression.replaceChildren()
  const section=chordPlan.slice(page,page+8)
  ui.progression.style.gridTemplateColumns='repeat('+section.length+',minmax(0,1fr))'
  section.forEach(({at,name,caption},i)=>{
   const btn=document.createElement('button'),title=document.createElement('span')
   title.textContent=caption
   btn.append(title,name)
   btn.disabled=chordPlan[page+i+1]?.at<=frames[0].at
   btn.title=btn.disabled?'前奏 · 起音前':name+' · 跳至 '+at.toFixed(2)+' 秒'
   btn.onclick=()=>jump(Math.max(frames[0].at,at))
   ui.progression.append(btn)
  })
 }
 const btn=ui.progression.children[j-page]
 if(!btn)return
 const start=chordPlan[j].at,span=(chordPlan[j+1]?.at??end)-start
 btn.style.setProperty('--played',Math.min(100,100*(t-start)/span)+'%')
}
function contextAt(notes,j){
 const event=chordPlan[j]
 if(red){
  const [start,root,name]=changes[j]
  return {start,root,name,tones:[root,(root+(name==='Cm'?3:4))%12,(root+7)%12]}
 }
 const pcs=[...new Set(notes.map(n=>n.m%12))]
 const fromModel=event?.btc&&event.name!=='—'
 const name=fromModel?event.name:event?.written||ui.chord.textContent.trim()
 const type=fromModel?'伴奏和弦 · BTC 推测':event?.written?'原谱标注':ui.source.textContent
 const m=/^([A-G])([#♯b♭]?)(maj7|m7|7|m|dim|sus2|sus4|aug|dim7|6|m6|9|m9)?$/.exec(name)
 if(m&&(pcs.length>=3||event?.written||fromModel)){
  const root=({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+12+(['#','♯'].includes(m[2])?1:m[2]?-1:0))%12
  const intervals={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],dim:[0,3,6],sus2:[0,2,7],sus4:[0,5,7],aug:[0,4,8],dim7:[0,3,6,9],6:[0,4,7,9],m6:[0,3,7,9],9:[0,4,7,10,2],m9:[0,3,7,10,2]}
  return {start:index,root,tones:intervals[m[3]||''].map(i=>(root+i)%12),name,type}
 }
 return {start:index,tones:pcs,name,type}
}
let old='',pixels=215
function resetStudy(){
 pixels=red?440:215
 scanMotifs()
 old=''
 ui.study.hidden=piano;ui.timing.hidden=!red||piano
 ui.adjust.hidden=!!ui.version.selectedIndex
 ui.lesson.classList.toggle('guitar',!piano)
 if(piano)return
 ui.diagram.dataset.shape=''
 prepareProgression()
 paintBoard=mountBoard(ui.neck.clientWidth)
 ui.roll.style.height=101+strings*21+'px'
}
function drawTab(){
 const c=ui.timeline,w=c.clientWidth,h=101+strings*21,scale=devicePixelRatio
 if(c.width!==Math.round(w*scale)||c.height!==Math.round(h*scale)){c.width=Math.round(w*scale);c.height=Math.round(h*scale)}
 const g=c.getContext('2d')
 g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,w,h)
 const cursor=w*.28,x=s=>cursor+(s-t)*pixels
 if(red&&!document.body.classList.contains('show')){
  g.fillStyle='#8cc9bb66'
  for(let j=Math.max(0,Math.floor((t-cursor/pixels)*100));j<lead.env.length&&x(j/100)<w;j++)g.fillRect(x(j/100),23-lead.env[j]*.21,1.5,lead.env[j]*.21)
 }
 g.font='bold 15px "Microsoft YaHei",sans-serif';g.textAlign='center'
 for(let s=1;s<=strings;s++){g.fillStyle='#718392';g.fillRect(0,55+s*21,w,1)}
 for(let j=Math.floor(t-cursor/pixels);x(j)<w;j++){
  if(j<0)continue
  g.fillStyle='#304453';g.fillRect(x(j),21,1,h-21);g.fillStyle='#91a9bc';if(!red||!changes.some(([a])=>Math.abs(a-j)<.22))g.fillText(j+'s',x(j),16)
 }
 if(red)for(const [at,,name] of changes){g.fillStyle=shade;g.fillRect(x(at),19,2,h-19);g.fillText(name,x(at)+19,15)}
 drawMotifs(g,x,w)
 for(let i=index;i>=0&&(i===index||x(frames[i].at)>-80);i--)draw(i)
 for(let i=index+1;i<frames.length&&x(frames[i].at)<w+20;i++)draw(i)
 function draw(i){
  for(let n of frames[i].hit){
   let a=x(n.t),b=x(n.e),y=55+n.s*21
   if(n.bend?.length)drawCurve(g,n,x,y)
   if(t>=n.t&&t<n.e){g.fillStyle='#ffd375';g.fillRect(a,y-1,b-a,2)}
   const sounding=t>=n.t&&t<n.e
   g.fillStyle=sounding?gold:'#98afbd'
   const foot=h-13
   g.fillRect(a,foot-15,1.5,16);g.fillRect(a,foot,Math.max(2,b-a-5),3)
   g.fillStyle=sounding?gold:'#0a171b';g.fillRect(a-11,y-9,22,18)
   g.fillStyle=sounding?'#111925':'#ecfaff';g.fillText(n.f,a,y+5)
  }
 }
 g.fillStyle='#ffcb701c';g.fillRect(cursor-11,0,22,h);g.fillStyle=gold;g.fillRect(cursor,0,1,h)
 g.fillStyle='#0a171b';g.fillRect(0,0,63,h)
 g.font='bold 15px "Microsoft YaHei",sans-serif';g.fillStyle=shade
 for(let j=0;j<3;j++)g.fillText('TAB'[j],15,h/2-19+j*22)
 const tuning=tuningForBoard()
 for(let j=0;j<strings;j++)g.fillText(note(tuning[j]),42,81+j*21)
 g.fillRect(62,76,2,21*(strings-1)+1)
}
ui.timeline.onclick=e=>{
 if(e.offsetX<64)return
 const at=t+(e.offsetX-ui.timeline.clientWidth*.28)/pixels
 jump(frames.reduce((a,b)=>Math.abs(a.at-at)<Math.abs(b.at-at)?a:b).at)
}
function boxLabel(b){
 return b.name+(red&&b.hi-b.lo>4?'延伸':'')+' · '+b.lo+'–'+b.hi+' 品'
}
function gripGuide(frame,c,tuning,notes){
 const put=(id,value)=>ui[id].textContent=value
 const next=frame.box.after,q=frames[next]
 put('prepare',q?'下一把位 · '+(q.home>frame.home?'往琴身 →':'← 往琴头'):'换把提示')
 put('shiftCue',q?boxLabel(q.box):'保持当前把位')
 put('destination',q?'再过 '+(next-index)+' 组 · '+q.hit[0].s+' 弦 '+q.hit[0].f+' 品':'本段结束前无需换把')
 const roles=['根音','小二度','大二度','小三音','大三音','四度','减五音','五音','增五音','六度','小七音','大七音']
 const label=n=>{
  const pc=(n.m+Math.round(pitchAt(n,t)))%12
  if(c.root==null)return flat[pc]
  return flat[pc]+' · '+(c.tones.includes(pc)?roles[(pc-c.root+12)%12]:'和弦外音')
 }
 const info=notes.map(label).join(' / ')||'休止'
 put('playedName',notes.map(n=>flat[(n.m+Math.round(pitchAt(n,t)))%12]).join('·')||'—')
 document.getElementById('rootKey').hidden=c.root==null
 document.getElementById('scaleKey').hidden=!red
 put('rootName',flat[c.root]||'')
 put('toneKind',c.root==null?'同名音':'和弦音')
 put('farKind',c.root==null?'把位外同名音':'把位外和弦音')
 put('toneNames',c.tones.filter(pc=>pc!==c.root).map(pc=>flat[pc]).join('·'))
 put('interval',notes.length>1?notes.map(n=>flat[n.m%12]).join(' · '):info)
 document.getElementById('interval').title=info
 // Prefer a complete compact voicing on adjacent strings near the hand.
 let grip=notes.length?notes:frame.hit,cost=Infinity
 if(c.root!=null&&c.tones.length<=4){
  for(let s=1;s<=strings-c.tones.length+1;s++){
   const options=c.tones.map((_,i)=>s+i).map(str=>c.tones.flatMap(pc=>{
    const first=(pc-tuning[str-1]%12+12)%12
    return [first,first+12,first+24].filter(f=>f<=24&&Math.abs(f-frame.home-1.5)<=6).map(f=>({s:str,f,pc}))
   }))
   const shapes=options.reduce((rows,choices)=>rows.flatMap(row=>choices.filter(x=>!row.some(y=>x.pc===y.pc)).map(x=>[...row,x])),[[]])
   for(const triad of shapes){
    const frets=triad.map(x=>x.f)
    const span=Math.max(...frets)-Math.min(...frets)
    if(span>3)continue
    const score=span+s*.2+frets.reduce((sum,f)=>sum+Math.abs(f-frame.home-1.5),0)
    if(score<cost){cost=score;grip=triad}
   }
  }
 }
 ui.gripMap.querySelector('span').textContent=cost<Infinity?'参考指型':'当前弦品'
 put('voicing',c.root!=null||c.type==='原谱标注'||c.type.includes('BTC')?c.name:notes.length?'实弹':'休止')
 const first=Math.max(0,Math.min(...grip.map(x=>x.f)))
 const count=Math.max(5,Math.max(...grip.map(x=>x.f))-first+1)
 const x=f=>32+(f-first+.5)*228/count,y=s=>20+(s-1)*13
 let svg='<svg viewBox="0 0 264 '+(16+strings*13)+'" width="100%" height="100%" text-anchor="middle" font-size="10" fill="#b6cecc">'
 for(let i=0;i<count;i++)svg+='<text x="'+x(first+i)+'" y="10">'+(first+i)+'</text><path stroke="#345050" d="M'+(32+i*228/count)+' 14v'+strings*13+'"/>'
 for(let s=1;s<=strings;s++){
  const point=grip.find(n=>n.s===s)
  svg+='<text x="7" y="'+(y(s)+3)+'">'+s+'</text><path stroke="#426362" d="M32 '+y(s)+'H260"/>'
  if(!point){svg+='<text x="22" y="'+(y(s)+3)+'">×</text>';continue}
  const active=notes.some(n=>n.s===s&&n.f===point.f)
  svg+='<circle data-string="'+s+'" data-position="'+point.f+'" cx="'+x(point.f)+'" cy="'+y(s)+'" r="5.6" fill="'+(active?gold:shade)+'"/>'
 }
 // Keep the diagram in place during repeated attacks of the same shape.
 const shape=grip.map(n=>n.s+'-'+n.f).join('/')
 if(ui.diagram.dataset.shape!==shape){
  ui.diagram.dataset.shape=shape
  ui.diagram.innerHTML=svg+'</svg>'
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   ui.diagram.animate([{opacity:.54},{opacity:1}],{duration:130})
 }
 for(const dot of ui.diagram.querySelectorAll('circle')){
  const active=notes.some(n=>n.s===+dot.dataset.string&&n.f===+dot.dataset.position)
  dot.setAttribute('fill',active?gold:shade)
 }
}
function study(){
 if(piano||index<0)return
 drawTab()
 const f=frames[index],notes=f.ns.filter(n=>n.t<=t&&n.e>t)
 let j=f.changeIndex
 while(chordPlan[j+1]?.at<=t)j++
 const c=contextAt(notes,j)
 paintBoard(f,c,notes)
 showProgression(j)
 const pcs=notes.map(n=>(n.m+Math.round(pitchAt(n,t)))%12)
 const id=index+'-'+j+'-'+pcs.join(',')
 if(old===id)return
 old=id
 markMotif()
 ui.zone.textContent=boxLabel(f.box)
 ui.boardCounter.textContent=ui.pos.textContent
 ui.chordSource.textContent=red?'伴奏和弦 · A♭ 大调推测':c.type
 ui.harmony.textContent=c.tones.map(p=>flat[p]).join(' · ')
 const n=f.hit[0]
 ui.passage.textContent='当前演奏'+(n.review?' · 听辨候选':parts[+track.value]?.guitar?' · 弦品建议':'')
 ui.detail.textContent=!notes.length?'等待下一音':n.bend?.length?n.s+' 弦 '+n.f+' 品 · 推弦 '+flat[n.m%12]+' → '+flat[(n.m+Math.round(Math.max(...n.bend.map(p=>p[1]))))%12]:notes.map(k=>k.s+' 弦 '+k.f+' 品').join(' / ')
 ui.onset.textContent=f.at.toFixed(3)+' s'+(red&&n.review?' · 快段听辨草稿，需复核':'')
 ui.phraseTip.textContent=ui.info.textContent
 Array.from(ui.progression.children).forEach((b,k)=>b.classList.toggle('on',k+planPage===j))
 gripGuide(f,c,tuningForBoard(),notes)
 const deg=['1','♭2','2','♭3','3','4','♯4','5','♭6','6','♭7','7']
 const played=pcs.map(p=>(p+4)%12)
 ui.grade.innerHTML=red?[...new Set([0,2,4,5,7,9,11,...played])].sort((a,b)=>a-b).map(d=>'<i class="'+(played.includes(d)?'lit':'')+'">'+deg[d]+'</i>').join(''):''
}
