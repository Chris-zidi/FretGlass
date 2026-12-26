const motifPanel=document.getElementById('motifs'),motifList=document.getElementById('motifList'),motifHint=document.getElementById('motifHint')
let motifs=[]
function scanMotifs(){
 motifs=[];motifPanel.hidden=true
 if(piano)return
 const tones=frames.map(f=>f.hit.length===1&&!f.hit[0].bend?f.hit[0].m:NaN)
 const blocks=(i,n)=>tones.slice(i,i+n)
 function add(i,n,count,title,tip){
  const groups=Array.from({length:count},(_,j)=>blocks(i+j*n,n))
  const stop=i+n*count
  motifs.push({i,n,stop,groups,title,tip,start:frames[i].at,finish:frames[stop]?.at??end})
 }
 // A returning neighbour cell, repeated at successive scale steps.
 for(let i=0;i+8<tones.length;i++){
  const p=blocks(i,9),step=p[3]-p[0]
  const second=d=>Math.abs(d)===1||Math.abs(d)===2
  if(!second(step)||!second(p[6]-p[3])||Math.sign(step)!==Math.sign(p[6]-p[3]))continue
  if(![0,3,6].every(k=>p[k]===p[k+2]&&second(p[k+1]-p[k])&&Math.sign(p[k+1]-p[k])===Math.sign(p[1]-p[0])))continue
  if(frames.slice(i+1,i+9).some((f,j)=>f.at-frames[i+j].at>.55))continue
  const exact=p.slice(0,6).every((v,j)=>p[j+3]-v===step)
  add(i,3,3,(step<0?'下行':'上行')+'模进 · '+(exact?'等距':'音阶式'),'先弹每组首音，再加邻音并回到首音。'+(exact?'每组平移相同半音数。':'半音和全音会变化，别照搬品距。'))
  i+=8
 }
 for(let i=0;i+3<tones.length;i++){
  const p=blocks(i,4),d=p[1]-p[0]
  if(Math.abs(d)!==1||!p.every((v,j)=>v===p[0]+j*d))continue
  const repeated=tones.slice(0,i).some((_,k)=>k+4<=i&&p.every((v,j)=>tones[k+j]===v))
  add(i,4,1,'半音'+(d>0?'上行':'下行')+(repeated?' · 再现':''),repeated?'和前段音高相同，是原位重复。对照两次落点的时值。':'每次走半音。同弦时一品一音，换弦时先找目标音。')
  i+=3
 }
 motifs.sort((a,b)=>a.i-b.i)
 if(!motifs.length)return
 motifPanel.hidden=false
 motifList.replaceChildren('谱面分析 · 点选半速循环')
 for(const m of motifs){
  const btn=document.createElement('button')
  const sec=m.start+(red?156:0)
  btn.textContent=Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0')+' '+m.title
  btn.onclick=()=>{
   resetLoop();A=m.start;B=m.finish
   ui.a.textContent='A '+A.toFixed(2);ui.b.textContent='B '+B.toFixed(2)
   ui.speed.value=.5;changeRate(0);jump(A);markMotif()
   if(!playing)play.click()
  }
  motifList.append(btn);m.btn=btn
 }
}
function markMotif(){
 if(!motifs.length)return
 const m=motifs.find(m=>index>=m.i&&index<m.stop)||motifs.find(m=>m.i>index)||motifs.at(-1)
 if(!m)return
 for(const q of motifs)q.btn.setAttribute('aria-pressed',String(q===m&&index>=q.i&&index<q.stop))
 const pitches=m.groups.map(g=>g.map(v=>flat[v%12]).join('–')).join('  /  ')
 const warning=frames.slice(m.i,m.stop).some(f=>f.hit.some(n=>n.review))?' · 快段待复核':''
 motifHint.textContent=(index<m.i?'接下来 · ':index>=m.stop?'回顾 · ':'练习 · ')+pitches+'　'+m.tip+warning
}
function drawMotifs(g,x,w){
 for(const m of motifs){
  if(x(m.start)>w||x(m.finish)<0)continue
  m.groups.forEach((_,j)=>{
   const i=m.i+j*m.n,l=x(frames[i].at)-7,r=x(frames[i+m.n]?.at??end)-9
   g.fillStyle=index>=i&&index<i+m.n?'#ffda85':'#70e6d3'
   g.fillRect(l,46,Math.max(1,r-l),2)
   g.fillText(m.groups.length===1?'半音':(j+1)+'组',(l+r)/2,41)
  })
 }
}
