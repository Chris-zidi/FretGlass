import lead from './lead.json'
import {railStart} from './chordrail.js'
const changes=lead.changes,revised=lead.rows.map(n=>n.t)
const flat='C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ')
const shade='#60e5cf',gold='#ffd375'
const priorEdits=JSON.parse(localStorage.getItem('red-lead-v2')||'{}')
const v3Edits=JSON.parse(localStorage.getItem('red-lead-v3')||'{}')
const edits=JSON.parse(localStorage.getItem('red-lead-v5')||'{}')
// Keep one movable-do reference across the solo, including its held final 7.
// A bend changes the scale degree, while small vibrato on a harmonic does not.
const boardScale=[0,2,4,5,7,9,11]
const degreeNames=['1','♭2','2','♭3','3','4','♯4','5','♭6','6','♭7','7']
let guitarKey=0,estimatedKey=false
const boardStep=m=>((m-guitarKey)%12+12)%12
const degreeAtStep=d=>red&&d===1?'♯1':hotel&&videoSolo&&d===8?'♯5':degreeNames[d]
const boardDegree=m=>degreeAtStep(boardStep(m))
const playedPitch=n=>n.m+(n.harmonic?0:Math.round(pitchAt(n,t)))
function chooseBoardKey(){
 const part=parts[+track.value]||parts[0]
 estimatedKey=false
 if(red||hotel)return red?lead.tonic:videoSolo?2:11
 if(Number.isInteger(part.fifths))return (part.fifths*7+60)%12
 const key=part.writtenKey
 if(key){
  const name=key.key.replace('#','♯').replace('b','♭')
  const pc=Math.max(names.indexOf(name),flat.indexOf(name))
  if(pc>=0)return (pc+(key.scale==='minor'?3:0))%12
 }
 // Imported scores with no key signature: estimate from the whole part, not
 // from a single chord. Never silently use Red Swan's key on another song.
 estimatedKey=true
 const w=Array(12).fill(0)
 for(const f of frames)for(const n of f.hit)w[n.m%12]+=Math.min(n.e-n.t,.8)
 const strength=w.map((_,i)=>boardScale.reduce((s,k)=>s+w[(i+k)%12],0)+.16*w[i]+.06*w[(i+7)%12])
 return strength.indexOf(Math.max(...strength))
}
function retime(){
 if(hotel)return   // hotel rows are prebuilt with bends; the version switcher is Red Swan only
 const v=ui.version.selectedIndex
 if(v===0){
  // Calibrations belong to this revision alone. Preserve written rests.
  parts[0].notes=lead.rows.map((n,i)=>{
   const t=edits[i]??n.t, next=edits[i+1]??lead.rows[i+1]?.t??lead.duration
   const gap=(lead.rows[i+1]?.t??lead.duration)-n.e
   return {...n,t,e:Math.min(next,gap>0?t+(n.e-n.t):next)}
  })
  return
 }
 const source=v===1?lead.v3:v===2?lead.prior:phrases.flatMap((rows,i)=>rows.map(([sec,m])=>{
  const s=m>=79?1:m>=74?2:3
  return {m,t:+(sec-156).toFixed(3),s,f:m-[0,64,59,55][s],bar:i+1}
 }))
 const saved=v===1?v3Edits:v===2?priorEdits:{}
 parts[0].notes=source.map((n,i)=>{
  const bend=v===3?null:bends.get(n.t)
  const delta=bend?Math.round(Math.max(...bend.map(p=>p[1]))):0
  return {...n,t:saved[i]??n.t,e:saved[i+1]??source[i+1]?.t??29,bend,m:n.m-delta,f:n.f-delta}
 })
}
function reloadTiming(){
 const prev=t
 retime();setup();jump(frames.reduce((a,b)=>Math.abs(a.at-prev)<Math.abs(b.at-prev)?a:b).at)
}
ui.version.onchange=()=>{resetLoop();reloadTiming()}
for(const delta of [-.02,.02,0]){
 let btn=document.createElement('button')
 btn.textContent=delta===0?'重置此音':delta<0?'提前 20 ms':'延后 20 ms'
 btn.onclick=()=>{
  if(ui.version.selectedIndex)return
  const at=delta?frames[index].at+delta:revised[index]
  if(at<0||at<=(frames[index-1]?.at??-1)+.045||at>=(frames[index+1]?.at??lead.duration)-.045)return
  edits[index]=+at.toFixed(3)
  localStorage.setItem('red-lead-v5',JSON.stringify(edits));reloadTiming()
 }
 ui.adjust.append(btn)
}
// Build the guide from this track only. GP chord labels take priority;
// without labels, mark the attacks of recognised complete triads/sevenths.
let chordPlan=[],planPage=-1
function prepareProgression(){
 planPage=-1
 ui.progression.replaceChildren()
 chordPlan=red?changes.filter(([at])=>at<end).map(([at,root,name])=>({at,name,caption:{3:'V',8:'I',0:'iii',1:'IV',5:'新调 I'}[root]})):[]
 const markers=parts[+track.value]?.markers
 if(!red&&markers?.length)chordPlan=markers
 else if(!red){
  const labelled=frames.some(f=>f.hit.some(n=>n.label))
  for(const f of frames){
   const written=f.hit.find(n=>n.label)?.label
   const name=labelled?written:identifyChord([...new Set(f.ns.map(n=>n.m%12))])?.[0]
   if(name&&(name!==chordPlan.at(-1)?.name||f.bar!==chordPlan.at(-1)?.bar))
    chordPlan.push({at:f.at,name,written,bar:f.bar,caption:'第 '+f.bar+' 小节'+(written?'':' · 推测')})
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
 const page=railStart(j,chordPlan.length)
 if(planPage!==page){
  planPage=page
  ui.progression.replaceChildren()
  const section=chordPlan.slice(page,page+4)
  for(let i=0;i<4;i++){
   const btn=document.createElement('button'),title=document.createElement('span')
   if(!section[i]){
    btn.disabled=true;btn.textContent='—';btn.setAttribute('aria-label','结束')
    ui.progression.append(btn);continue
   }
   const {at,name,caption}=section[i]
   btn.dataset.at=at
   title.textContent=red?at.toFixed(1)+'s · '+caption:caption
   if(hotel){title.dataset.bar=page+i+1;btn.setAttribute('aria-label',caption+' '+name)}
   btn.append(title,name)
   btn.disabled=chordPlan[page+i+1]?.at<=frames[0].at
   btn.title=btn.disabled?'前奏 · 起音前':name+' · 跳至 '+at.toFixed(2)+' 秒'
   btn.onclick=()=>jump(hotel?at:Math.max(frames[0].at,at))
   ui.progression.append(btn)
  }
 }
 const btn=ui.progression.children[j-page]
 if(!btn)return
 const start=chordPlan[j].at,span=(chordPlan[j+1]?.at??end)-start
 btn.style.setProperty('--played',Math.max(0,Math.min(100,100*(t-start)/Math.max(.001,span)))+'%')
}
function contextAt(notes,j){
 const event=chordPlan[j]
 if(red){
  const [start,root,name]=changes[j]
  return {start,root,name,tones:[root,(root+(name==='Cm'?3:4))%12,(root+7)%12]}
 }
 const pcs=[...new Set(notes.map(n=>n.m%12))]
 const fromModel=event?.btc&&event.name!=='—'
 const marked=fromModel||hotel&&videoSolo&&event
 const name=marked?event.name:event?.written||ui.chord.textContent.trim()
 const type=hotel?'伴奏和弦 · 推测':fromModel?'伴奏和弦 · BTC 推测':event?.written?'原谱标注':ui.source.textContent
 const m=/^([A-G])([#♯b♭]?)(maj7|m7|7|m|dim|sus2|sus4|aug|dim7|6|m6|9|m9)?$/.exec(name)
 if(m&&(pcs.length>=3||event?.written||marked)){
  const root=({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+12+(['#','♯'].includes(m[2])?1:m[2]?-1:0))%12
  const intervals={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],dim:[0,3,6],sus2:[0,2,7],sus4:[0,5,7],aug:[0,4,8],dim7:[0,3,6,9],6:[0,4,7,9],m6:[0,3,7,9],9:[0,4,7,10,2],m9:[0,3,7,10,2]}
  return {start:index,root,tones:intervals[m[3]||''].map(i=>(root+i)%12),name,type}
 }
 return {start:index,tones:pcs,name,type}
}
let old='',pixels=215
function resetStudy(){
 pixels=hotel?Math.max(174,Math.min(350,Math.round(innerWidth*.21))):red?440:215
 scanMotifs()
 old=''
 ui.study.hidden=piano;ui.timing.hidden=!red||piano
 ui.adjust.hidden=!!ui.version.selectedIndex
 ui.lesson.classList.toggle('guitar',!piano)
 if(piano)return
 guitarKey=chooseBoardKey()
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
 if(hotel)drawHotelBars(g,x,w,h)
 else for(let j=Math.floor(t-cursor/pixels);x(j)<w;j++){
  if(j<0)continue
  g.fillStyle='#304453';g.fillRect(x(j),21,1,h-21);g.fillStyle='#91a9bc';if(!red||!changes.some(([a])=>Math.abs(a-j)<.22))g.fillText(j+'s',x(j),16)
 }
 if(red)for(const [at,,name] of changes){g.fillStyle=shade;g.fillRect(x(at),19,2,h-19);g.fillText(name,x(at)+19,15)}
 if(hotel){g.fillStyle='#ffcb701c';g.fillRect(cursor-11,0,22,h);g.fillStyle=gold;g.fillRect(cursor,0,1,h)}
 // The single-lead video's gesture lane occupies the motif caption row.
 const gestures=hotel&&videoSolo
 if(!gestures)drawMotifs(g,x,w)
 for(let i=index;i>=0&&(i===index||x(frames[i].at)>-80);i--)draw(i)
 for(let i=index+1;i<frames.length&&x(frames[i].at)<w+20;i++)draw(i)
 function draw(i){
  for(let n of frames[i].hit){
   if(!hotelAudible(n))continue
   let a=x(n.t),b=x(n.e),y=55+n.s*21
   if(n.bend?.length||n.slide?.length)drawCurve(g,n,x,y)
   if(gestures&&(n.kind==='勾弦'||n.kind==='击弦')){
    g.fillStyle=shade;g.fillText(n.kind==='击弦'?'H':'P',a,57)
   }
   if(n.review){g.fillStyle='#ffa68d';g.fillText('?',n.dead?a-13:a,n.dead?y+5:y-11)}
   if(t>=n.t&&t<n.e){g.fillStyle='#ffd375';g.fillRect(a,y-1,b-a,2)}
   const sounding=t>=n.t&&t<n.e
   g.fillStyle=sounding?gold:'#98afbd'
   const foot=h-13
   g.fillRect(a,foot-15,1.5,16);g.fillRect(a,foot,Math.max(2,b-a-5),3)
   const size=gestures?Math.min(22,Math.max(14,b-a)):22
   g.fillStyle=sounding?gold:'#0a171b';g.fillRect(a-size/2,y-9,size,18)
   g.fillStyle=sounding?'#111925':hotel&&n.voice===1?shade:'#ecfaff'
   g.fillText(gestures?tabFret(n):n.f,a,y+5,size-1)
   if(n.harmonic){g.fillStyle=shade;g.fillText('◇ 8va 泛音',a+56,y+16)}
  }
 }
 if(!hotel){g.fillStyle='#ffcb701c';g.fillRect(cursor-11,0,22,h);g.fillStyle=gold;g.fillRect(cursor,0,1,h)}
 g.fillStyle='#0a171b';g.fillRect(0,0,63,h)
 g.font='bold 15px "Microsoft YaHei",sans-serif';g.fillStyle=shade
 for(let j=0;j<3;j++)g.fillText('TAB'[j],15,h/2-19+j*22)
 const tuning=tuningForBoard()
 for(let j=0;j<strings;j++)g.fillText((j+1)+'弦',41,81+j*21)
 g.fillRect(62,76,2,21*(strings-1)+1)
}
ui.timeline.onclick=e=>{
 if(e.offsetX<64)return
 const at=t+(e.offsetX-ui.timeline.clientWidth*.28)/pixels
 jump(frames.reduce((a,b)=>Math.abs(a.at-at)<Math.abs(b.at-at)?a:b).at)
}
function boxLabel(b){
 return b.name+(red&&b.name!=='滑弦区'&&b.hi-b.lo>4?'延伸':'')+' · '+b.lo+'–'+b.hi+' 品'
}
function gripGuide(frame,c,tuning,notes){
 const put=(id,value)=>ui[id].textContent=value
 const next=frame.box.after,q=frames[next],landing=q?.hit.find(k=>!k.dead&&hotelAudible(k))
 put('prepare',q?'下一把位 · '+(q.home===frame.home?'同区准备':q.home>frame.home?'往琴身 →':'← 往琴头'):'换把提示')
 put('shiftCue',q?boxLabel(q.box):'保持当前把位')
 put('destination',landing?'再过 '+(next-index)+' 组 · '+landing.s+' 弦 '+tabFret(landing)+' 品':q?'闷音后准备换把':'本段结束前无需换把')
 const roles=['根音','小二度','大二度','小三音','大三音','四度','减五音','五音','增五音','六度','小七音','大七音']
 const label=n=>{
  const pc=playedPitch(n)%12
  if(c.root==null)return boardDegree(pc)
  const d=(pc-c.root+12)%12
  return (n.harmonic?'高音 ':'')+boardDegree(pc)+' · '+(c.tones.includes(pc)?roles[d]:d===2?'九音':'和弦外音')
 }
 const info=notes.map(label).join(' / ')||'休止'
 put('playedName',notes.map(n=>boardDegree(playedPitch(n))).join('·')||'—')
 document.getElementById('rootKey').hidden=c.root==null
 document.getElementById('scaleKey').hidden=!red
 put('rootName',c.root==null?'':boardDegree(c.root))
 put('toneKind',c.root==null?'同名音':'和弦音')
 put('farKind',c.root==null?'把位外同名音':'把位外和弦音')
 put('toneNames',c.tones.filter(pc=>pc!==c.root).map(pc=>boardDegree(pc)).join('·'))
 put('interval',notes.length>1?notes.map(n=>boardDegree(playedPitch(n))).join(' · '):info)
 document.getElementById('interval').title=info
 // Prefer a complete compact voicing on adjacent strings near the hand.
 let grip=notes.length?notes:frame.hit.filter(n=>!n.dead),cost=Infinity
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
  const active=notes.some(n=>n.s===s&&Math.round(n.f+motionAt(n,n.slide,t))===point.f)
  svg+='<circle data-string="'+s+'" data-position="'+point.f+'" cx="'+x(point.f)+'" cy="'+y(s)+'" r="6.3" fill="'+(active?gold:shade)+'"/>'
  const digit=boardDegree(tuning[s-1]+point.f)
  svg+='<text data-degree="'+digit+'" x="'+x(point.f)+'" y="'+(y(s)+3.1)+'" font-size="'+(digit.length>1?8:10)+'" fill="#082828" font-weight="bold">'+digit+'</text>'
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
  const active=notes.some(n=>n.s===+dot.dataset.string&&Math.round(n.f+motionAt(n,n.slide,t))===+dot.dataset.position)
  dot.setAttribute('fill',active?gold:shade)
 }
}
function soloGestureTip(n){
 if(n.dead)return 'X 是闷音。左手轻搭弦，拨出短促的擦弦声。'
 if(n.kind==='勾弦')return 'P 是勾弦。低品手指先按好，高品手指轻勾离弦。'
 if(n.kind==='击弦')return 'H 是击弦。左手指尖击在目标品，右手不用再拨。'
 const slide=n.slide?.length?'沿 '+n.s+' 弦从 '+tabFret(n)+' 品滑到 '+tabFret(n,1)+' 品':''
 if(!n.bend?.length)return slide?slide+'，中途不重复拨弦。':''
 const first=n.bend[0][1],last=n.bend.at(-1)[1]
 const peak=Math.max(...n.bend.map(p=>p[1])),mark=bendMark(n,peak)
 const amount={'1½':'三个半音',Full:'两个半音','¾':'四分之三音','½':'一个半音','¼':'四分之一音'}[mark]
 const release=peak-last>.6&&last<.5?'，再回落':''
 const action=mark==='揉'?'保持品位，轻揉琴弦':
  first>.25?(first-last>.25?'先把弦推到位，拨响后回落':'保持推弦高度，再次拨响'):
  amount?'推高'+amount+release:'轻推琴弦'+release
 const gesture=n.kind?.includes('推揉')?'推高'+amount+'，稳住后揉弦，再回落':
  n.kind==='推弦加揉弦'?'推高'+amount+'，保持推力再揉弦':action
 if(!slide)return gesture+'。'
 const shift=n.slide.find(p=>p[1]!==n.slide[0][1])
 const bend=n.bend.find(p=>p[1]!==0)
 return shift&&bend&&shift[0]<bend[0]?slide+'，再'+gesture+'。':gesture+'，'+slide+'。'
}
function study(){
 if(piano||index<0)return
 drawTab()
 const f=frames[index],active=f.ns.filter(n=>n.t<=t&&n.e>t&&hotelAudible(n))
 const notes=active.filter(n=>!n.dead),muted=active.length>0&&!notes.length
 if(hotel&&videoSolo)showBendGauge(notes.find(n=>n.bend))
 let j=hotel?hotelBar(t):f.changeIndex
 while(chordPlan[j+1]?.at<=t)j++
 const c=contextAt(notes,j)
 ui.neck.dataset.time=t
 paintBoard(f,c,notes)
 showProgression(j)
 const pcs=notes.map(n=>playedPitch(n)%12)
 const id=index+'-'+j+'-'+pcs.join(',')+'-'+notes.map(n=>Math.round(motionAt(n,n.slide,t))).join(',')+(muted?'X':'')
 if(old===id)return
 old=id
 markMotif()
 if(hotel)hotelPosition(j)
 ui.zone.textContent=boxLabel(f.box)
 ui.boardCounter.textContent=ui.pos.textContent
 ui.chordSource.textContent='首调 1 = '+flat[guitarKey]+(estimatedKey?'（推测）':'')+' · '+(red?'伴奏推测':c.type)
 ui.harmony.textContent=c.tones.map(boardDegree).join(' · ')
 const video=hotel&&videoSolo
 // On a ringing double stop the most recent attack can end before its partner.
 const n=(video&&active.length?active.find(k=>k.t===f.at)||active[0]:f.hit.find(hotelAudible))||f.hit[0]
 ui.passage.textContent=(hotel&&!video&&j>=24?['主奏 · 和声','主奏 · 谱音','和声 · 谱音'][hotelVoice+1]:'当前演奏')+(n.review?' · 听辨候选':!video&&parts[+track.value]?.guitar?' · 弦品建议':'')
 const place=n.s+' 弦 '+tabFret(n)+' 品'
 const effect=n.kind||(n.bend?.length?'推弦':'')
 const dest=n.slide?Math.round(n.f+n.slide.at(-1)[1]):null
 ui.detail.textContent=muted?active.map(k=>k.s+' 弦 X').join(' / ')+' · 闷音':!notes.length?'休止 · 等待下一音':effect?place+(dest!==null?' → '+dest+' 品':'')+' · '+effect:notes.map(k=>k.s+' 弦 '+k.f+' 品').join(' / ')
 if(hotel&&notes.length>1)ui.detail.textContent=notes.map(k=>k.s+' 弦 '+k.f+(k.slide?'→'+(k.f+k.slide.at(-1)[1]):'')+' 品').join(' / ')
 ui.detail.title=ui.detail.textContent
 ui.onset.textContent=(video?n.t:f.at).toFixed(3)+' s'+(red&&n.review?' · 待复核':'')
 const tip=n.harmonic?(c.root===5?'同一个 7，换到 F 和弦成了九音。若改唱 1 = F，它就是 2。':'7 是 E♭ 的大三音。可按 1 弦 15 品，在弦长中点轻触并拨弦，发出高八度泛音。'):
  n.kind==='推后上滑'?'2 推到 3 后上滑，下一声落在高音 7。过渡奏法待复核。':
  red&&n.t===15.471?'从 ♭7 滑过 7，落在 1。这里换回 I 级和弦，听主音落稳。':
  n.kind==='全音推放'?'保持 '+n.s+' 弦 '+n.f+' 品，推高两半音后回落，不重复拨弦。':
  n.kind==='全音推弦'?'保持原品，推到 '+boardDegree(n.m+2)+'，听准目标音。':
  dest!==null?'沿 '+n.s+' 弦从 '+n.f+' 品滑到 '+dest+' 品，中途不重复拨弦。':''
 ui.phraseTip.textContent=video?(active.length&&soloGestureTip(n)||hotelHint(j)):
  hotel?(j===9||j===17?hotelHint(j):tip||hotelHint(j)):notes.length?tip||ui.info.textContent:'松弦，等下一次起音。'
 Array.from(ui.progression.children).forEach((b,k)=>{
  b.classList.toggle('on',k+planPage===j)
  b.classList.toggle('past',k+planPage<j)
  b.classList.toggle('next',k+planPage===j+1&&!!b.dataset.at)
  if(k+planPage===j)b.setAttribute('aria-current','step')
  else b.removeAttribute('aria-current')
 })
 gripGuide(f,c,tuningForBoard(),notes)
 if(muted){
  ui.playedName.textContent='X'
  ui.interval.textContent=ui.interval.title='闷音'
 }
 const played=pcs.map(boardStep)
 ui.grade.innerHTML=red?[...new Set([...boardScale,...played])].sort((a,b)=>a-b).map(d=>'<i class="'+(played.includes(d)?'lit':'')+'">'+degreeAtStep(d)+'</i>').join(''):''
}
