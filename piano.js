// One page contains complete onset groups; both notations use the same x coordinate.
const ink=['#ffae68','#c599ff']
let pageKey='',locations=[]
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
  pageKey=key
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' 316" preserveAspectRatio="none" fill="#f2f4ff">'
  const text=(x,y,s,fs=15,col='#ecedf7',font='system-ui')=>{svg+='<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+fs+'" font-family="'+font+'" text-anchor="middle">'+s+'</text>'}
  const line=(x,y,b,e,c='#787f96',w=1)=>{svg+='<path d="M'+x+' '+y+'L'+b+' '+e+'" stroke="'+c+'" stroke-width="'+w+'"/>'}
  text(39,19,'1 = C',13);text(39,44,'右手',14,ink[1]);text(39,92,'左手',14,ink[0])
  line(8,116,W-8,116,'#363d54')
  for(let h of [0,1]){
   const top=h?150:237
   for(let k=0;k<5;k++)line(25,top+k*10,W-10,top+k*10,'#858ba0')
   text(49,top+(h?30:10),h?'\ue050':'\ue062',40,'white','Bravura')
  }
  line(25,150,25,277,'white',2)
  svg+='<path d="M22 150 Q6 152 15 193 Q19 209 8 213 Q19 217 15 233 Q6 273 22 277 Q11 271 20 234 Q24 218 11 213 Q24 208 20 193 Q11 155 22 150" fill="white"/>'
  locations=rows.map((f,j)=>{
   let x=85+(j+.5)*dx
   if(!j||rows[j-1].bar!==f.bar){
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
     const deg=(sharp?'♭':'')+(step+1)
     text(x,numY,deg,15)
     for(let a=0;a<Math.min(3,Math.abs(oct-4));a++)text(x+8+a*3,numY+(oct>4?-9:4),'•',8)
     const top=h?150:237
     for(let z=top-10;z>=y;z-=10)line(x-10,z,x+10,z,'white')
     for(let z=top+50;z<=y;z+=10)line(x-10,z,x+10,z,'white')
     if(sharp)text(x-13,y,'\ue260',31,'white','Bravura')
     const q=n.beats??1
     const xx=ys.some(z=>Math.abs(z-y)===5)?x+10:x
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
 const left=locations[index-first]
 const held=frames[index].ns.filter(n=>n.t<=t&&t<(n.up??n.e))
 const stamp=index+':'+held.map(n=>n.m).join(',')
 if(stamp!==litNotes){
  litNotes=stamp
  ui.staff.querySelector('.touches').innerHTML=held.map(n=>{
   const y=staffY(n),color=ink[n.h],carry=n.t<frames[index].at
   const start=rows.findIndex(f=>f.hit.includes(n))
   const from=start<0?85:locations[start]
   const tail=carry?'<path d="M'+from+' '+y+' H'+left+'" stroke="'+color+'" stroke-width="3" opacity=".65"/>':''
   return tail+'<circle cx="'+left+'" cy="'+y+'" r="9" stroke="'+color+'" stroke-width="2" fill="'+color+'" fill-opacity="'+(carry?.72:.18)+'"/>'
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
