// Preserve finger assignments across sustained notes. Favor a four-fret window.
const fingers=['空弦','食指','中指','无名指','小指']
let neckStart=0,neckColumns=13,neckCenter=0,neckSpan=0
function planLeft(){
 let home=1
 frames.forEach((frame,i)=>{
  const down=frame.ns.filter(n=>n.f>0).sort((a,b)=>a.f-b.f||a.s-b.s)
  const upcoming=frames.slice(i,i+5).flatMap(f=>f.hit).filter(n=>n.f>0)
  if(down.length){
   let low=down[0].f,high=down.at(-1).f
   for(const n of upcoming){
    if(Math.max(high,n.f)-Math.min(low,n.f)>3)break
    low=Math.min(low,n.f);high=Math.max(high,n.f)
   }
   home=Math.max(1,Math.min(low,Math.max(home,high-3)))
  }
  frame.home=home
  const taken=new Set(down.filter(n=>n.t<frame.at).map(n=>n.finger))
  for(const n of down){
   if(n.t<frame.at)continue
   const want=n.f-home+1
   n.finger=[1,2,3,4].filter(j=>!taken.has(j)).sort((a,b)=>Math.abs(a-want)-Math.abs(b-want))[0]
   taken.add(n.finger)
  }
 })
 // One coordinate system for the whole track, including the four-fret hand window.
 let low=24,high=0
 for(const f of frames){
  low=Math.min(low,f.home,...f.hit.map(n=>n.f))
  high=Math.max(high,Math.min(24,f.home+3),...f.hit.map(n=>n.f))
 }
 neckColumns=Math.min(25,Math.max(13,high-low+3))
 neckStart=Math.max(0,Math.min(25-neckColumns,Math.floor((low+high-neckColumns+1)/2)))
 neckCenter=(fx(low)+fx(high))/2
 neckSpan=fx(high)-fx(low)+6
}
const rig=new T.Group()
world.add(rig)
let digits=[],palm,thumb,wrist,markers=[],center=0
function makeRig(){
 clear(rig);digits=[];markers=[]
 rig.visible=!piano
 if(piano)return
 const skin=0x87c9e7
 function oval(a,b,c){
  let m=mesh(rig,new T.SphereGeometry(1,32,20),skin,0,0,0,.47)
  m.scale.set(a,b,c);return m
 }
 
 const vertices=[],faces=[]
 const rows=[[-10,-1.25,1.68,.9],[-7,-.95,1.36,.72],[-6,-.72,1.45,.71],[-5.3,-.45,1.94,.8],[-4.45,-.14,2.17,.79],[-3.7,0,2.11,.65],[-3.3,0,1.93,.42],[-3.06,0,1.58,.1]]
 rows.forEach(([y,x,w,z],j)=>{
  for(let k=0;k<40;k++){
   const a=k*Math.PI/20,dx=Math.cos(a),dz=Math.sin(a)
   vertices.push(x+w*dx,y-(j>4?.32*dx**2:0),.26+z*dz)
   let m=j*40+k,n=j*40+(k+1)%40
   if(j)faces.push(m-40,m,n,n,n-40,m-40)
  }
 })
 const shape=new T.BufferGeometry()
 shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));shape.setIndex(faces);shape.computeVertexNormals()
 palm=mesh(rig,shape,skin,0,0,0,.57)
 thumb=oval(.51,2.65,.52)
 for(let i=0;i<4;i++){
  const curve=new T.CatmullRomCurve3([v(),v(0,1,0),v(0,2,0),v(0,3,0)])
  let tube=mesh(rig,new T.TubeGeometry(curve,24,.35,12,false),skin,0,0,0,.62)
  const tip=oval(.33,.37,.36),nail=oval(.21,.29,.07);nail.material.color.setHex(0xc2ebff)
  const ring=mesh(rig,new T.TorusGeometry(.45,.058,10,36),0xffce72,0,0,.3)
  digits.push({curve,tube,tip,nail,ring})
 }
 if(readyHands)for(const m of rig.children)m.visible=false
 for(let s=1;s<=strings;s++)markers.push(mesh(rig,new T.SphereGeometry(.18),M,0,sy(s),.35))
}
function bendDigit(d,i,root,end){
 let p=d.curve.points
 p[0].copy(root);p[3].copy(end)
 p[1].lerpVectors(root,end,.43);p[1].z+=1.75;p[1].y+=.83;p[1].x+=(i-1.5)*.26
 p[2].lerpVectors(root,end,.82);p[2].z+=1.17;p[2].y+=end.z>1?.96:.6;p[2].x+=(i-1.5)*.16
 d.curve.updateArcLengths()
 const geo=d.tube.geometry,attr=geo.attributes.position
 const basis=d.curve.computeFrenetFrames(24,false)
 for(let j=0;j<=24;j++){
  let u=j/24,a=d.curve.getPointAt(u),radius=(.49-.18*u+.042*Math.cos(4*Math.PI*u))*(i===3?.85:1)
  for(let k=0;k<=12;k++){
   let theta=k*Math.PI/6
   const b=a.clone().addScaledVector(basis.normals[j],-Math.cos(theta)*radius).addScaledVector(basis.binormals[j],Math.sin(theta)*radius)
   attr.setXYZ(j*13+k,b.x,b.y,b.z)
  }
 }
 attr.needsUpdate=true;geo.computeVertexNormals();d.tube.frustumCulled=false
 d.tip.position.copy(end);d.nail.position.copy(end).add(v(0,.16,.36))
}
function leftFrame(){
 if(piano||index<0)return
 const f=frames[index],next=frames[index+1]||f
 const u=next!==f?Math.max(0,Math.min(1,1-(next.at-t)/Math.min(.17,(next.at-f.at)*.62))):0
 const mix=u*u*(3-2*u)
 const mid=q=>.65*fx(q.home+1)+.35*fx(q.home+2)
 center=T.MathUtils.lerp(mid(f),mid(next),mix)

 palm.position.x=center
 thumb.position.set(center-1,-.1,-1.48);thumb.rotation.z=.27
 drawStrings(f)
 const floating=Math.sin(performance.now()*.00165)*.062
 const points=[v(center-2.6,-1.56,-1.55)],weights=[0]
 const find=(q,i)=>q.ns.find(n=>n.finger===i+1&&n.f>0)
 for(let i=0;i<4;i++){
  const d=digits[i],n=find(f,i),m=find(next,i)
  let from=n&&n.e>t?n:null
  
  function target(q,note){
   return note?v(fx(note.f),sy(note.s)+stretch(note),.56):v(mid(q)+(i-1.5)*1.19+.22*Math.sin(q.at+i),[.55,.94,.24,-.94][i]+.22*Math.cos(q.at+i),[1.48,1.89,2.15,1.88][i])
  }
  const end=from?target(f,from):target(f,null).lerp(target(next,m),mix)
  weights.push(from?1:mix**3)
  if(!from&&!m)end.y+=.12*Math.sin(4*t+i)
  if(!from&&m)end.z+=Math.sin(mix*Math.PI)*.7
  let root=v(center+(i-1.5)*1.08,-3.59+[0,.29,.16,-.2][i],.33)
  points.push(end);if(readyHands)d.tip.position.copy(end);else bendDigit(d,i,root,end)
  d.ring.visible=!!from;d.tip.material.color.setHex(from?0xffce72:0x87c9e7)
  if(from)d.ring.position.set(fx(from.f),sy(from.s)+stretch(from),.37)
 }
 if(readyHands){
  const depth=q=>Math.max(0,-sy(q.hit[0]?.s??3))
  const hand=v(center-.35,-7.18-.55*T.MathUtils.lerp(depth(f),depth(next),mix)+.14*Math.sin(Math.PI*mix)+floating,-1.92+.1*Math.sin(Math.PI*mix))
  const actor=actors[0]
  placeWrist(actor,hand,points,weights)
  // Oppose the thumb behind the neck, away from the four fretting fingers.
  actor.measure[0].offset.set(-1.36,3.95,.26)
  for(let i=0;i<5;i++){
   const measure=actor.measure[i],root=hand.clone().add(measure.offset)
   const direction=i?v((i-2.5)*.11,1,.37):v(.44,1,.08)
   const neutral=root.add(direction.setLength(measure.reach*(i?.71:.97)))
   if(!i||!weights[i])points[i]=neutral
   else if(weights[i]<1)points[i].lerp(neutral,1-mix)
  }
  spreadTips([{targets:points,weights,side:1}])
  articulate(0,hand,points,weights.map(w=>+(w===1)))
 }
 markers.forEach((mark,i)=>{
 const n=f.ns.find(n=>n.s===i+1&&n.e>t)
 mark.visible=!!n;if(n)mark.position.set(fx(n.f),sy(n.s)+stretch(n),.35)
 })
}
function fretLabel(i){
 const canvas=document.createElement('canvas')
 canvas.width=384;canvas.height=192
 const c=canvas.getContext('2d')
 c.scale(3,3);c.fillStyle='#eaf5ff';c.font='bold 49px "Microsoft YaHei",sans-serif';c.textAlign='center';c.fillText(i,64,49)
 const tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true}))
 tag.position.set(fx(i),strings*.31+.67,0);tag.scale.set(1.65,.825,1);base.add(tag)
}


