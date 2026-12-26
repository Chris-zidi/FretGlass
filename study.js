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
function contextAt(at){
 if(red){
  let [start,root,name]=changes.findLast(c=>c[0]<=at)
  return {start,root,name,tones:[root,(root+(name==='Cm'?3:4))%12,(root+7)%12],type:'BTC 推测 · '+(name==='Cm'?'小三和弦':'大三和弦')}
 }
 const pcs=[...new Set(frames[index].ns.map(n=>n.m%12))]
 const name=ui.chord.textContent.trim()
 const m=/^([A-G])([#♯b♭]?)(maj7|m7|7|m)?$/.exec(name)
 if(m&&(pcs.length>=3||frames[index].hit.some(n=>n.label))){
  const root=({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+12+(['#','♯'].includes(m[2])?1:m[2]?-1:0))%12
  const intervals={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10]}
  return {start:index,root,tones:intervals[m[3]||''].map(i=>(root+i)%12),name,type:ui.source.textContent}
 }
 return {start:index,tones:pcs,name,type:ui.source.textContent}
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
 ui.progression.replaceChildren()
 if(red)for(const [sec,root,name] of changes){
  let btn=document.createElement('button');btn.textContent=name;btn.onclick=()=>jump(Math.max(frames[0].at,sec));ui.progression.append(btn)
 }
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
   if(i===index&&t<n.e){g.fillStyle='#ffd375';g.fillRect(a,y-1,b-a,2)}
   g.fillStyle=i===index?gold:'#98afbd'
   const foot=h-13
   g.fillRect(a,foot-15,1.5,16);g.fillRect(a,foot,Math.max(2,b-a-5),3)
   g.fillStyle=i===index?gold:'#101013';g.fillRect(a-11,y-9,22,18)
   g.fillStyle=i===index?'#111925':'#ecfaff';g.fillText(n.f,a,y+5)
  }
 }
 g.fillStyle='#ffcb701c';g.fillRect(cursor-11,0,22,h);g.fillStyle=gold;g.fillRect(cursor,0,1,h)
 g.fillStyle='#101013';g.fillRect(0,0,63,h)
 g.font='bold 15px "Microsoft YaHei",sans-serif';g.fillStyle=shade
 for(let j=0;j<3;j++)g.fillText('TAB'[j],15,h/2-19+j*22)
 const tuning=parts[+track.value]?.tuning?.length?parts[+track.value].tuning:[64,59,55,50,45,40]
 for(let j=0;j<strings;j++)g.fillText(note(tuning[j]),42,81+j*21)
 g.fillRect(62,76,2,21*(strings-1)+1)
}
ui.timeline.onclick=e=>{
 if(e.offsetX<64)return
 const at=t+(e.offsetX-ui.timeline.clientWidth*.28)/pixels
 jump(frames.reduce((a,b)=>Math.abs(a.at-at)<Math.abs(b.at-at)?a:b).at)
}
function gripGuide(frame,c,tuning){
 const put=(id,value)=>document.getElementById(id).textContent=value
 const notes=frame.hit
 const next=frames.findIndex((q,i)=>i>index&&q.home!==frame.home)
 const q=frames[next]
 put('prepare',q?'再过 '+(next-index)+' 组 · '+(q.home>frame.home?'往琴身 →':'← 往琴头'):'本段结束前')
 put('shiftCue',q?'第 '+q.home+' 把位 · '+q.hit[0].s+' 弦 '+q.hit[0].f+' 品':'保持当前把位')
 const roles=['根音','小二度','大二度','小三音','大三音','四度','减五音','五音','增五音','六度','小七音','大七音']
 const label=n=>{
  const pc=n.m%12
  if(c.root==null)return flat[pc]+' · '+n.s+' 弦 '+n.f+' 品'
  return flat[pc]+' · '+(c.tones.includes(pc)?roles[(pc-c.root+12)%12]:'和弦外音')
 }
 const info=notes.map(label).join(' / ')
 put('playedName',notes.map(n=>flat[n.m%12]).join('·'))
 document.getElementById('rootKey').hidden=c.root==null
 document.getElementById('scaleKey').hidden=!red
 put('rootName',flat[c.root]||'')
 put('toneNames',c.tones.filter(pc=>pc!==c.root).map(pc=>flat[pc]).join('·'))
 put('interval',info)
 document.getElementById('interval').title=info
 // Prefer a complete compact voicing on adjacent strings near the hand.
 let grip=notes,cost=Infinity
 if(c.root!=null){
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
 put('voicing',cost<Infinity?c.name:'实弹指型')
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
 document.getElementById('diagram').innerHTML=svg+'</svg>'
}
function study(){
 if(piano||index<0)return
 drawTab()
 let f=frames[index],c=contextAt(t),id=index+'-'+c.start
 if(old===id)return
 old=id
 markMotif()
 let low=Math.min(f.home,...f.hit.map(n=>n.f)),high=Math.max(Math.min(24,f.home+3),...f.hit.map(n=>n.f))
 ui.zone.textContent=(low?'第 '+low+' 把位':'开放把位')+'　'+low+' – '+high+' 品'
 ui.harmony.textContent=c.name+'　'+c.tones.map(p=>flat[p]).join(' · ')
 const n=f.hit[0],role=['根音','三音','五音'][c.tones.indexOf(n.m%12)]||'和弦外音'
 ui.detail.textContent=n.bend?.length?'推弦 · '+flat[n.m%12]+' → '+flat[(n.m+Math.round(Math.max(...n.bend.map(p=>p[1]))))%12]:c.type+'　'+(red?flat[n.m%12]+' 是'+role:'')
 ui.onset.textContent=f.at.toFixed(3)+' s'+(red&&f.hit[0].review?' · 快段听辨草稿，需复核':'')
 Array.from(ui.progression.children).forEach((b,j)=>b.classList.toggle('on',changes[j][0]===c.start))
 const tuning=parts[+track.value]?.tuning?.length?parts[+track.value].tuning:[64,59,55,50,45,40]
 gripGuide(f,c,tuning)
 const start=neckStart,step=1092/neckColumns,H=33+strings*24
 const deg=['1','♭2','2','♭3','3','4','♯4','5','♭6','6','♭7','7']
 ui.grade.innerHTML=red?[...new Set([0,2,4,5,7,9,11,(n.m+4)%12])].sort((a,b)=>a-b).map(d=>'<i class="'+((n.m+4)%12===d?'lit':'')+'">'+deg[d]+'</i>').join(''):''
 
 let svg='<svg viewBox="0 0 1130 '+H+'" width="100%" text-anchor="middle" font-size="14" font-family="Microsoft YaHei,sans-serif">'
 // Keep the board fixed. Only the playing window and attacks move.
 const inside=k=>start+k>=low&&start+k<=high
 const first=Math.max(low,start),last=Math.min(high,start+neckColumns-1)
 svg+='<defs><linearGradient id="rw" x2="0" y2="1"><stop stop-color="#102727"/><stop offset="1" stop-color="#081617"/></linearGradient><radialGradient id="lit"><stop stop-color="#ffbe4e" stop-opacity=".86"/><stop offset="1" stop-color="#ffb34d" stop-opacity="0"/></radialGradient></defs><rect x="2" y="23" width="1126" height="'+(H-26)+'" fill="url(#rw)" rx="5"/>'
 svg+='<rect data-zone="'+low+'" x="'+(37+(first-start)*step)+'" y="22" width="'+((last-first+1)*step)+'" height="'+(H-27)+'" fill="#47dab7" fill-opacity=".16" stroke="'+shade+'" rx="8"/>'
 for(let k=0;k<neckColumns;k++){
  const a=37+(k+.5)*step
  svg+='<text x="'+a+'" y="16" font-weight="700" fill="'+(inside(k)?shade:'#90a9ab')+'">'+(start+k)+'</text><path stroke="#314849" d="M'+(a+step/2)+' 26V'+(H-7)+'"/>'
 }
 for(let s=1;s<=strings;s++){
  let y=13+s*24
  svg+='<text x="16" y="'+(y+5)+'" fill="#abc6d6">'+flat[tuning[s-1]%12]+'</text><path stroke="#547171" stroke-width="1" d="M37 '+y+'H1126"/>'
  for(let k=0;k<neckColumns;k++){
   let a=37+(k+.5)*step,p=(tuning[s-1]+start+k)%12,on=f.hit.some(n=>n.s===s&&n.f===start+k)
   const chord=c.tones.includes(p),root=p===c.root
   if(!on&&!inside(k)){
    if(chord)svg+='<circle cx="'+a+'" cy="'+y+'" r="4" fill="#102424" stroke="#487976"/>'
    continue
   }
   const scale=red&&[0,2,4,5,7,9,11].includes((p+4)%12)
   if(!on&&!chord&&!scale)continue
   if(on)svg+='<circle data-fret="'+(start+k)+'" fill="url(#lit)" r="22" cx="'+a+'" cy="'+y+'"/>'
   const fill=on?gold:root?shade:'#112929',ink=on||root?'#081818':chord?'#baffed':'#98b6b4'
   svg+='<circle cx="'+a+'" cy="'+y+'" r="'+(on?12:chord?10.8:8)+'" fill="'+fill+'" stroke="'+(on?gold:chord?shade:'none')+'"/><text x="'+a+'" y="'+(y+4)+'" font-size="'+(on?14:chord?13:11)+'" fill="'+ink+'">'+flat[p]+'</text>'
  }
 }
 ui.neck.innerHTML=svg.replace('<svg ','<svg preserveAspectRatio="none" ')+'</svg>'
}
window.addEventListener('resize',()=>{if(frames.length)study()})



