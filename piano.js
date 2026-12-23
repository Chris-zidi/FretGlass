// One page contains complete onset groups; both notations use the same x coordinate.
const ink=['#ffae68','#c599ff']
let pageKey='',locations=[]
const noteHeads=new Map()
let litNotes=''
function staffY(n){
 const step=[0,1,1,2,2,3,4,4,5,5,6,6][n.m%12]
 return (n.h?190:277)-5*(7*(Math.floor(n.m/12)-1)+step-(n.h?30:18))
}
function pianoScore(){
 if(!piano||index<0)return
 const size=Math.max(5,Math.min(16,Math.floor(ui.paper.clientWidth/66)))
 const first=Math.floor(index/size)*size,rows=frames.slice(first,first+size)
 const W=Math.max(740,ui.paper.clientWidth),dx=(W-106)/size
 const key=[W,first,size].join('-')
 if(pageKey!==key){
  noteHeads.clear();pageKey=key;barStrip(rows,dx,W)
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' 316" preserveAspectRatio="none" fill="#f2f4ff">'
  const text=(x,y,s,fs=15,col='#ecedf7',font='system-ui')=>{svg+='<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+fs+'" font-family="'+font+'" text-anchor="middle">'+s+'</text>'}
  const line=(x,y,b,e,c='#787f96',w=1)=>{svg+='<path d="M'+x+' '+y+'L'+b+' '+e+'" stroke="'+c+'" stroke-width="'+w+'"/>'}
  text(39,19,'1 = '+flat[tonic()],13);text(39,44,'右手',14,ink[1]);text(39,92,'左手',14,ink[0])
  line(8,116,W-8,116,'#363d54')
  for(let h of [0,1]){
   const top=h?150:237
   for(let k=0;k<5;k++)line(25,top+k*10,W-10,top+k*10,'#858ba0')
   if(tonic()===10){
    text(61,h?170:267,'\ue260',28,'white','Bravura')
    text(71,h?155:252,'\ue260',28,'white','Bravura')
   }
   text(tonic()===10?40:49,top+(h?30:10),h?'\ue050':'\ue062',40,'white','Bravura')
  }
  line(25,150,25,277,'white',2)
  svg+='<path d="M22 150 Q6 152 15 193 Q19 209 8 213 Q19 217 15 233 Q6 273 22 277 Q11 271 20 234 Q24 218 11 213 Q24 208 20 193 Q11 155 22 150" fill="white"/>'
  const accidentals=new Map()
  locations=rows.map((f,j)=>{
   let x=85+(j+.5)*dx
   if(!j||rows[j-1].bar!==f.bar){
    accidentals.clear()
    line(x-dx/2,8,x-dx/2,108,'#333c54');line(x-dx/2,150,x-dx/2,277)
    text(x-dx/2+7,132,f.bar,11,'#9ba6c4')
   }
   for(let h of [1,0]){
    const notes=f.hit.filter(n=>n.h===h).sort((a,b)=>a.m-b.m)
    const ys=[]
    for(const [k,n] of notes.entries()){
     const pc=n.m%12,oct=Math.floor(n.m/12)-1,step=[0,1,1,2,2,3,4,4,5,5,6,6][pc],sharp=[1,3,6,8,10].includes(pc)
     let y=staffY(n)
     const numY=(h?44:94)+(notes.length-1-2*k)*Math.min(9,22/notes.length)
     const deg=degrees[(pc-tonic()+12)%12]
     const register=Math.floor((n.m-60+(tonic()>6?12-tonic():-tonic()))/12)
     text(x,numY,deg,15)
     for(let a=0;a<Math.min(3,Math.abs(register));a++)text(x+8+a*3,numY+(register>0?-9:6),'•',8)
     const top=h?150:237
     for(let z=top-10;z>=y;z-=10)line(x-10,z,x+10,z,'white')
     for(let z=top+50;z<=y;z+=10)line(x-10,z,x+10,z,'white')
     const accidentalKey=h+'-'+oct+'-'+step
     const wasFlat=accidentals.get(accidentalKey)??(tonic()===10&&(step===6||step===2))
     if(sharp!==wasFlat)text(x-13,y,sharp?'\ue260':'\ue261',31,'white','Bravura')
     accidentals.set(accidentalKey,sharp)
     const q=n.beats??1
     const xx=ys.some(z=>Math.abs(z-y)===5)?x+10:x
     noteHeads.set(n,xx)
     text(xx,y,q>=3.8?'\ue0a2':q>=1.9?'\ue0a3':'\ue0a4',40,'white','Bravura')
     ys.push(y)
    }
    if(ys.length){
     const hi=Math.min(...ys),lo=Math.max(...ys),q=notes[0].beats??1
     const down=(hi+lo)/2<(h?170:257),sx=x+(down?-5.5:5.5),sy=down?lo+29:hi-29
     if(q<3.8)line(sx,down?hi:lo,sx,sy,'white',1.4)
     if(q<.8)text(sx+5,sy,q<.42?(down?'\ue243':'\ue242'):(down?'\ue241':'\ue240'),36,'white','Bravura')
     text(x,h?142:309,notes.map(n=>n.finger||'–').join(' '),13,ink[h])
    }
   }
   return x
  })
  ui.staff.innerHTML=svg+'<g class="touches" pointer-events="none"/></svg>'
  litNotes=''
 }
 highlightBar(frames[index].bar)
 const left=locations[index-first]
 const held=frames[index].ns.filter(n=>n.t<=t&&t<(n.up??n.e))
 const stamp=index+':'+held.map(n=>n.m).join(',')
 if(stamp!==litNotes){
  litNotes=stamp
  ui.staff.querySelector('.touches').innerHTML=held.map(n=>{
   if(!noteHeads.has(n))return ''
   const y=staffY(n),color=ink[n.h]
   return '<circle cx="'+noteHeads.get(n)+'" cy="'+y+'" r="9" stroke="'+color+'" stroke-width="2" fill="'+color+'" fill-opacity=".14"/>'
  }).join('')
 }
 ui.scan.style.left=(100*left/W)+'%'
}
ui.paper.onclick=e=>{
 const rect=ui.paper.getBoundingClientRect(),x=(e.clientX-rect.left)*Math.max(740,rect.width)/rect.width
 const j=locations.reduce((a,b,i)=>Math.abs(b-x)<Math.abs(locations[a]-x)?i:a,0)
 const size=Math.max(5,Math.min(16,Math.floor(ui.paper.clientWidth/66)))
 jump(frames[Math.floor(index/size)*size+j].at)
}
window.addEventListener('resize',pianoScore)
function glassHand(x,h,targets){
 const dir=h?1:-1,skin=0xb6d9ff
 function oval(px,py,pz,a,b,c){
  const m=mesh(moving,new T.SphereGeometry(1,22,14),skin,px,py,pz,.36)
  m.scale.set(a,b,c);return m
 }
 const palm=oval(x,-4.95,1.65,1.88,1.73,.68)
 palm.rotation.z=.14*dir
 oval(x+.3*dir,-7.1,1.63,1.18,1.85,.55)
 for(let i=0;i<5;i++){
  const root=v(x+dir*[-1.22,-.83,.02,.83,1.46][i],i?-3.96:-4.95,1.72)
  const end=targets[i]||v(x+dir*[-2.17,-1,.04,1,1.8][i],[-2.95,-1.4,-.91,-1.54,-2.19][i],1.34)
  let curve=new T.CatmullRomCurve3([root,root.clone().lerp(end,.46).add(v(dir*(i-2)*.12,.15,.46)),root.clone().lerp(end,.84).add(v(0,.15,.36)),end])
  const radius=i===4?.25:.32
  mesh(moving,new T.TubeGeometry(curve,18,radius,12,false),skin,0,0,0,.49)
  oval(end.x,end.y,end.z,radius,radius,radius)
  if(targets[i])mesh(moving,new T.TorusGeometry(.35,.034,8,32),h?R:L,end.x,end.y,end.z+.2)
 }
}

const barMap=new Map()
let shownBar=null
function analyzeBars(){
 barMap.clear();shownBar=null
 for(const f of frames){
  if(!barMap.has(f.bar))barMap.set(f.bar,{at:f.at,notes:[]})
  barMap.get(f.bar).notes.push(...f.hit)
 }
 for(const select of [ui.barFrom,ui.barTo])select.replaceChildren(...Array.from(barMap.keys(),n=>new Option('第 '+n+' 小节',n)))
 for(const b of barMap.values()){
  const weights=Array(12).fill(0)
  const bass=Math.min(...b.notes.map(n=>n.m))%12
  for(const n of b.notes)weights[n.m%12]+=(n.h?1:1.35)*Math.min(1.5,.6+(n.touch??n.e)-n.t)
  const total=weights.reduce((a,b)=>a+b)
  let best=0
  b.name='待定';b.text='和弦证据不足，先听最低音 '+flat[bass]+' 和旋律的关系。'
  for(let r=0;r<12;r++)for(const [suffix,type,steps] of [
   ['','大三和弦',[0,4,7]],['m','小三和弦',[0,3,7]],['dim','减三和弦',[0,3,6]],
   ['7','属七和弦',[0,4,7,10]],['m7','小七和弦',[0,3,7,10]],['maj7','大七和弦',[0,4,7,11]]]){
   const pcs=steps.map(d=>(r+d)%12)
   if(!pcs.every(x=>weights[x]))continue
   const coverage=pcs.reduce((a,x)=>a+weights[x],0)/total
   const score=coverage+(r===bass?.15:0)-.09*(steps.length-3)
   if(coverage<.56||score<=best)continue
   best=score;b.root=r;b.suffix=suffix;b.degree=roman(r,suffix);b.name=flat[r]+suffix
   b.text=type+'　'+pcs.map(x=>flat[x]).join(' · ')+'　｜　最低音 '+flat[bass]+(bass===r?' 是根音':pcs.includes(bass)?' 是和弦内音':' 可能是经过音')
  }
 }
}
function barStrip(rows,dx,W){
 ui.bars.replaceChildren()
 for(let i=0;i<rows.length;){
  const bar=rows[i].bar,b=barMap.get(bar),button=document.createElement('button')
  let j=i+1
  while(j<rows.length&&rows[j].bar===bar)j++
  button.style.left=100*(85+(i-.5)*dx)/W+'%'
  button.style.width=100*(j-i)*dx/W+'%'
  button.dataset.bar=bar
  button.textContent=bar+'　'+b.name+(b.degree?' · '+b.degree:'')
  button.title='第 '+bar+' 小节 · '+b.text
  button.onclick=e=>{if(!e.detail)jump(b.at)}
  ui.bars.append(button);i=j
 }
 shownBar=null;markRange()
}
function highlightBar(bar){
 if(shownBar===bar)return
 shownBar=bar
 for(const el of ui.bars.children)el.classList.toggle('now',el.dataset.bar===String(bar))
 const b=barMap.get(bar)
 ui.barTheory.textContent='第 '+bar+' 小节　'+b.name+'　'+(b.degree||'')+'　'+b.text+(analysisMode&&b.degree?'　｜　'+functionHint(b):'　·　整小节推测')
}
