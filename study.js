import revised from './timing.json'
// Approximate accompaniment from bass and pitch classes in the local mix.
const changes=[[0,8,'A♭'],[4.72,0,'C'],[8.36,1,'D♭'],[15.56,8,'A♭'],[19.19,0,'C'],[22.83,1,'D♭'],[26.46,3,'E♭']]
const flat='C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ')
const shade='#60e5cf',gold='#ffd375'
const edits=JSON.parse(localStorage.getItem('red-onsets-v1')||'{}')
function retime(){
 let i=0
 for(const group of phrases)for(const [sec] of group){
  parts[0].notes[i].t=ui.version.selectedIndex?sec-156:edits[i]??revised[i]
  i++
 }
 parts[0].notes.forEach((n,j)=>n.e=parts[0].notes[j+1]?.t??29)
}
function reloadTiming(){
 const i=index
 retime();setup();jump(frames[i]?.at??0)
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
  localStorage.setItem('red-onsets-v1',JSON.stringify(edits));reloadTiming()
 }
 ui.adjust.append(btn)
}
function contextAt(at){
 if(red){
  let [start,root,name]=changes.findLast(c=>c[0]<=at)
  return {start,root,name,tones:[root,(root+4)%12,(root+7)%12],type:'伴奏推测 · 大三和弦'}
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
 ui.roll.style.height=62+strings*21+'px'
}
function drawTab(){
 const c=ui.timeline,w=c.clientWidth,h=c.clientHeight,scale=devicePixelRatio
 if(c.width!==Math.round(w*scale)||c.height!==Math.round(h*scale)){c.width=Math.round(w*scale);c.height=Math.round(h*scale)}
 const g=c.getContext('2d')
 g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,w,h)
 const cursor=w*.28,x=s=>cursor+(s-t)*pixels
 g.font='bold 15px system-ui';g.textAlign='center'
 for(let s=1;s<=strings;s++){g.fillStyle='#718392';g.fillRect(0,16+s*21,w,1)}
 for(let j=Math.floor(t-cursor/pixels);x(j)<w;j++){
  if(j<0)continue
  g.fillStyle='#304453';g.fillRect(x(j),21,1,h-21);g.fillStyle='#91a9bc';if(!red||!changes.some(([a])=>Math.abs(a-j)<.22))g.fillText(j+'s',x(j),16)
 }
 if(red)for(const [at,,name] of changes){g.fillStyle=shade;g.fillRect(x(at),19,2,h-19);g.fillText(name,x(at)+19,15)}
 for(let i=index;i>=0&&x(frames[i].at)>-80;i--)draw(i)
 for(let i=index+1;i<frames.length&&x(frames[i].at)<w+20;i++)draw(i)
 function draw(i){
  for(let n of frames[i].hit){
   let a=x(n.t),b=x(n.e),y=16+n.s*21
   g.fillStyle=i===index?gold:'#98afbd'
   const foot=h-13
   g.fillRect(a,foot-15,1.5,16);g.fillRect(a,foot,Math.max(2,b-a-5),3)
   g.fillStyle=i===index?gold:'#101925';g.fillRect(a-11,y-9,22,18)
   g.fillStyle=i===index?'#111925':'#ecfaff';g.fillText(n.f,a,y+5)
  }
 }
 g.fillStyle=gold;g.fillRect(cursor,0,1.5,h)
 g.fillStyle='#0b1520';g.fillRect(0,0,63,h)
 g.font='bold 15px system-ui';g.fillStyle=shade
 for(let j=0;j<3;j++)g.fillText('TAB'[j],15,h/2-19+j*22)
 const tuning=parts[+track.value]?.tuning?.length?parts[+track.value].tuning:[64,59,55,50,45,40]
 for(let j=0;j<strings;j++)g.fillText(note(tuning[j]),42,42+j*21)
 g.fillRect(62,37,2,21*(strings-1)+1)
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
 ui.detail.textContent=c.type+'　'+(red?flat[n.m%12]+' 是'+role:'')
 ui.onset.textContent=f.at.toFixed(3)+' s'
 Array.from(ui.progression.children).forEach((b,j)=>b.classList.toggle('on',changes[j][0]===c.start))
 const tuning=parts[+track.value]?.tuning?.length?parts[+track.value].tuning:[64,59,55,50,45,40]
 const start=Math.max(0,Math.min(12,low-4)),step=60,H=37+strings*26
 let svg='<svg viewBox="0 0 820 '+H+'" width="100%" text-anchor="middle" font-size="14" font-family="system-ui">'
 svg+='<rect x="'+(37+(low-start)*step)+'" y="22" width="'+((high-low+1)*step)+'" height="'+(H-27)+'" fill="#123d40" stroke="'+shade+'" rx="8"/>'
 for(let k=0;k<13;k++){
  const a=67+k*step
  svg+='<text x="'+a+'" y="16" fill="#adc6d6">'+(start+k)+'</text><path stroke="#395263" d="M'+(a+30)+' 26V'+(H-7)+'"/>'
 }
 for(let s=1;s<=strings;s++){
  let y=14+s*26
  svg+='<text x="16" y="'+(y+5)+'" fill="#abc6d6">'+flat[tuning[s-1]%12]+'</text><path stroke="#56707f" d="M37 '+y+'H817"/>'
  for(let k=0;k<13;k++){
   let a=67+k*step,p=(tuning[s-1]+start+k)%12,on=f.hit.some(n=>n.s===s&&n.f===start+k)
   if(!on&&!c.tones.includes(p))continue
   let fill=on?gold:p===c.root?shade:'#0d202e'
   svg+='<circle cx="'+a+'" cy="'+y+'" r="12" fill="'+fill+'" stroke="'+(on?gold:shade)+'"/><text x="'+a+'" y="'+(y+4)+'" fill="'+(on||p===c.root?'#071924':shade)+'">'+flat[p]+'</text>'
  }
 }
 ui.neck.innerHTML=svg+'</svg>'
}
window.addEventListener('resize',()=>{if(frames.length)study()})
