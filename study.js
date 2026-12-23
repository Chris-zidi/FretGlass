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
 return {start:index,tones:pcs,name:ui.chord.textContent,type:ui.source.textContent}
}
let old='',pixels=215
function resetStudy(){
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
 g.font='bold 15px system-ui';g.textAlign='center'
 for(let s=1;s<=strings;s++){g.fillStyle='#718392';g.fillRect(0,55+s*21,w,1)}
 for(let j=Math.floor(t-cursor/pixels);x(j)<w;j++){
  if(j<0)continue
  g.fillStyle='#304453';g.fillRect(x(j),21,1,h-21);g.fillStyle='#91a9bc';if(!red||!changes.some(([a])=>Math.abs(a-j)<.22))g.fillText(j+'s',x(j),16)
 }
 if(red)for(const [at,,name] of changes){g.fillStyle=shade;g.fillRect(x(at),19,2,h-19);g.fillText(name,x(at)+19,15)}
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
 g.font='bold 15px system-ui';g.fillStyle=shade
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
function study(){
 if(piano||index<0)return
 drawTab()
 let f=frames[index],c=contextAt(t),id=index+'-'+c.start
 if(old===id)return
 old=id
 let low=Math.min(f.home,...f.hit.map(n=>n.f)),high=Math.max(Math.min(24,f.home+3),...f.hit.map(n=>n.f))
 ui.zone.textContent=(low?'第 '+low+' 把位':'开放把位')+'　'+low+' – '+high+' 品'
 ui.harmony.textContent=c.name+'　'+c.tones.map(p=>flat[p]).join(' · ')
 const n=f.hit[0],role=['根音','三音','五音'][c.tones.indexOf(n.m%12)]||'和弦外音'
 ui.detail.textContent=n.bend?.length?'推弦 · '+flat[n.m%12]+' → '+flat[(n.m+Math.round(Math.max(...n.bend.map(p=>p[1]))))%12]:c.type+'　'+(red?flat[n.m%12]+' 是'+role:'')
 ui.onset.textContent=f.at.toFixed(3)+' s'+(red&&f.hit[0].review?' · 快段听辨草稿，需复核':'')
 Array.from(ui.progression.children).forEach((b,j)=>b.classList.toggle('on',changes[j][0]===c.start))
 const tuning=parts[+track.value]?.tuning?.length?parts[+track.value].tuning:[64,59,55,50,45,40]
 const start=neckStart,step=1092/neckColumns,H=33+strings*24
 const deg=['1','♭2','2','♭3','3','4','♯4','5','♭6','6','♭7','7']
 ui.grade.innerHTML=red?[...new Set([0,2,4,5,7,9,11,(n.m+4)%12])].sort((a,b)=>a-b).map(d=>'<i class="'+((n.m+4)%12===d?'lit':'')+'">'+deg[d]+'</i>').join(''):''
 
 let svg='<svg viewBox="0 0 1130 '+H+'" width="100%" text-anchor="middle" font-size="14" font-family="system-ui">'
 svg+='<defs><linearGradient id="rw" x2="0" y2="1"><stop stop-color="#33231c"/><stop offset=".45" stop-color="#523b2b"/><stop offset="1" stop-color="#261a14"/></linearGradient><radialGradient id="lit"><stop stop-color="#ffbe4e" stop-opacity=".86"/><stop offset="1" stop-color="#ffb34d" stop-opacity="0"/></radialGradient></defs><rect x="2" y="23" width="1126" height="'+(H-26)+'" fill="url(#rw)" rx="5"/>'
 for(let i=0;i<64;i++)svg+='<path stroke="#150804" opacity=".19" d="M3 '+(25+i*2.25)+'q410 '+(Math.sin(i)*5)+' 1123 0"/>'
 svg+='<rect x="'+(37+(low-start)*step)+'" y="22" width="'+((high-low+1)*step)+'" height="'+(H-27)+'" fill="#48baa5" fill-opacity=".14" stroke="'+shade+'" rx="8"/>'
 for(let k=0;k<neckColumns;k++){
  const a=37+(k+.5)*step
  svg+='<text x="'+a+'" y="16" font-weight="700" fill="#e2edf8">'+(start+k)+'</text><path stroke="#af9f88" d="M'+(a+step/2)+' 26V'+(H-7)+'"/>'
 }
 for(let s=1;s<=strings;s++){
  let y=13+s*24
  svg+='<text x="16" y="'+(y+5)+'" fill="#abc6d6">'+flat[tuning[s-1]%12]+'</text><path stroke="#d5c5a9" stroke-width="1" d="M37 '+y+'H1126"/>'
  for(let k=0;k<neckColumns;k++){
   let a=37+(k+.5)*step,p=(tuning[s-1]+start+k)%12,on=f.hit.some(n=>n.s===s&&n.f===start+k)
   if(!on&&!c.tones.includes(p))continue
   if(on)svg+='<path data-fret="'+n.f+'" stroke="#ffd77c" stroke-opacity=".62" stroke-width="2" d="M'+a+' 22V'+(H-5)+'"/><circle fill="url(#lit)" r="24" cx="'+a+'" cy="'+y+'"/>'
   let fill=on?gold:p===c.root?'#e2b773':'#281e18'
   svg+='<circle cx="'+a+'" cy="'+y+'" r="12" fill="'+fill+'" stroke="'+(on?gold:'#ccb592')+'"/><text x="'+a+'" y="'+(y+4)+'" fill="'+(on||p===c.root?'#171111':'#ebd6b4')+'">'+flat[p]+'</text>'
  }
 }
 ui.neck.innerHTML=svg.replace('<svg ','<svg preserveAspectRatio="none" ')+'</svg>'
}
window.addEventListener('resize',()=>{if(frames.length)study()})



