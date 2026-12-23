import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const spread=[-1.88,-.8,.05,.86,1.69]
const smooth=u=>{u=T.MathUtils.clamp(u,0,1);return u*u*(3-2*u)}
let plans=[],travel=[],keyEvents=[],cameraPath=[]
function keyboard(){
 const white=new RoundedBoxGeometry(.973,8,.76,2,.055)
 const black=new RoundedBoxGeometry(.59,4.85,.64,2,.075)
 box(base,0x171419,0,-.45,-.72,54,10.5,.65)
 box(base,0x28191e,0,4.7,.15,54,1,.95)
 box(base,0xa42e2e,0,4.09,.4,53,.14,.14)
 let x=-26
 for(let n=21;n<=108;n++){
  const dark=[1,3,6,8,10].includes(n%12),z=dark?.59:0
  const m=keys[n]=mesh(base,dark?black:white,dark?0x12151d:0xf6f2e9,dark?x-.5:x,dark?1.58:0,z)
  m.userData={black:dark,rest:m.material.color.clone(),z}
  finishKey(m,dark,n)
  if(!dark)x++
 }
}
function assignFingers(){
 // Optimize ordered finger combinations for each hand, retaining held notes when possible.
 for(let h=0;h<2;h++){
  const sign=h?1:-1
  let center,held=[]
  for(const f of frames){
   const group=f.hit.filter(n=>n.h===h&&keys[n.m]).sort((a,b)=>sign*(a.m-b.m))
   if(!group.length)continue
   held=held.filter(n=>(n.touch??n.e)>f.at+.035&&!group.some(k=>k.m===n.m))
   let best=Infinity,choice=[]
   function choose(a,start){
    if(a.length<Math.min(5,group.length)){
     for(let i=start;i<=5-(Math.min(5,group.length)-a.length);i++)choose([...a,i],i+1)
     return
    }
    let offsets=a.map((i,j)=>keys[group[j].m].position.x-sign*spread[i])
    const mean=offsets.reduce((s,x)=>s+x,0)/a.length
    let cost=offsets.reduce((s,x)=>s+(x-mean)**2,0)+.35*(mean-(center??mean))**2
    a.forEach((i,j)=>{
     if(keys[group[j].m].userData.black&&(i===0||i===4))cost+=.52
     cost+=.05*Math.abs(i-2)
     for(const n of held)if((i+1-n.finger)*(group[j].m-n.m)*sign<=0)cost+=4
    })
    if(cost<best){best=cost;choice=a}
   }
   choose([],0)
   group.forEach((n,i)=>n.finger=i<choice.length?choice[i]+1:null)
   held=held.filter(n=>!group.some(k=>k.finger===n.finger||Math.abs(k.m-n.m)>13)).concat(group.filter(n=>n.finger))
   center=held.reduce((a,n)=>a+keys[n.m].position.x-sign*spread[n.finger-1],0)/held.length
  }
 }
}
// Wrist envelopes follow score time so seeks, repeats and slow playback are deterministic.
let wristEvents=[[],[]]
function wristHeight(h){
 const [prev,next]=pairAt(wristEvents[h])
 const elapsed=prev?t-prev.t:Infinity
 const remaining=next?next.t-t:Infinity
 // Smooth both sides of the strike; faster passages have less room for lift.
 const phase=smooth(remaining/.105)
 const down=prev?prev.press*(1-smooth((elapsed-.024)/.116)):0
 const recoil=prev?prev.press*.62*smooth(elapsed/.17)*smooth((.38-elapsed)/.21):0
 const prepare=next?next.lift*smooth(1-remaining/.32)*smooth(elapsed/.15):0
 const rest=prev?smooth((t-prev.release)/.4):0
 return (prepare+recoil+.19*rest-down)*phase-(next?next.press:0)*(1-phase)
}
function planMotion(){
 assignFingers()
 travel=[Array.from({length:5},()=>[]),Array.from({length:5},()=>[])]
 keyEvents=Array.from({length:109},()=>[])
 let active=[],centers=[null,null]
 plans=frames.map(f=>{
  active=active.filter(n=>{
   if((n.touch??n.e)<=f.at)return false
   if(f.hit.some(k=>k.m===n.m||k.h===n.h&&(k.finger===n.finger||Math.abs(k.m-n.m)>13))){
    n.release=f.at;return false
   }
   return true
  })
  active=active.concat(f.hit.filter(n=>keys[n.m]))
  f.ns=active
  for(const n of f.hit){
   if(!keys[n.m])continue
   keyEvents[n.m].push(n)
   if(n.finger)travel[n.h][n.finger-1].push(n)
  }
  for(let h=0;h<2;h++){
   const played=active.filter(n=>n.h===h&&n.finger)
   if(played.length)centers[h]=played.reduce((a,n)=>a+keys[n.m].position.x-(h?1:-1)*spread[n.finger-1],0)/played.length
  }
  return centers.slice()
 })
 for(let h=0;h<2;h++){
  const first=plans.find(q=>q[h]!=null)?.[h]??(h?6:-6)
  plans.forEach(q=>q[h]??=first)
 }
 wristEvents=[0,1].map(h=>{
  const events=[]
  frames.forEach((f,i)=>{
   const hit=f.hit.filter(n=>n.h===h)
   if(!hit.length)return
   const last=events.at(-1)
   const distance=last?Math.abs(plans[i][h]-last.x):0
   const strength=Math.min(1,Math.max(...hit.map(n=>n.vel??65))/100)
   events.push({t:f.at,x:plans[i][h],release:Math.max(...hit.map(n=>n.touch??n.e)),
    press:.095+.15*strength+.025*Math.min(3,hit.length-1),
    lift:(.14+Math.min(.39,distance*.088))*smooth((f.at-(last?.t??0))/.35)})
  })
  return events
 })
 // Precompute a steady view across surrounding phrases.
 let stable=0
 cameraPath=plans.map((q,i)=>{
  const around=plans.slice(Math.max(0,i-10),i+11).flat()
  const center=(Math.min(...around)+Math.max(...around))/2
  if(!i||Math.abs(center-stable)>3)stable=center
  return stable
 })
 for(const line of travel.flat())for(let i=0;i<line.length;i++){
  const n=line[i],next=line[i+1]
  n.up=Math.min(n.touch??n.e,n.release??Infinity,next?next.t-Math.min(.115,(next.t-n.t)*.38):Infinity)
  n.up=Math.max(n.t+.008,n.up)
 }
}
function pairAt(line){
 let a=0,b=line.length
 while(a<b){let j=(a+b)>>1;if(line[j].t<=t)a=j+1;else b=j}
 return [line[a-1],line[a]]
}
function keyDepth(n){
 if(!n)return 0
 return smooth((t-n.t+.048)/.048)*(1-smooth((t-(n.up??n.e))/.046))
}
function keyTarget(n,i){
 const m=keys[n.m],dark=m.userData.black
 return v(m.position.x,dark?.54:[-2.04,-1.26,-1.16,-1.28,-1.56][i],(dark?.99:.46)-keyDepth(n)*(dark?.13:.21))
}
function movingFinger(h,i,cx){
 const sign=h?1:-1,[prev,next]=pairAt(travel[h][i])
 const rest=v(cx+sign*[-2.48,-1.13,.03,1.09,2.06][i],[-1.97,.21,.62,.23,-.56][i],1.23+.035*i)
 if(prev&&t<=prev.up)return keyTarget(prev,i)
 const gap=next&&prev?next.t-prev.up:Infinity
 if(gap<.43){
  const u=smooth((t-prev.up)/gap)
  const pos=keyTarget(prev,i).lerp(keyTarget(next,i),u)
  pos.z+=.78*Math.sin(Math.PI*u)
  return pos
 }
 if(prev&&t<prev.up+.09)return keyTarget(prev,i).lerp(rest,smooth((t-prev.up)/.09))
 if(next&&next.t-t<.25){
  const u=smooth(1-(next.t-t)/.25)
  rest.lerp(keyTarget(next,i),u);rest.z+=.3*Math.sin(Math.PI*u)
 }
 return rest
}
// Wall time keeps the resting gesture alive while the transport is paused.
const quietHands=[0,0]
let lastBreath=0
function restingMotion(h,now,dt){
 const [before,after]=pairAt(wristEvents[h])
 const lull=smooth((t-(before?.t??-1))/.55)*smooth(((after?.t??Infinity)-t)/.32)
 quietHands[h]+=((playing?lull:1)-quietHands[h])*(1-Math.exp(-dt*4))
 const weight=.14+.86*quietHands[h],phase=now*1.58+h*.52+.21*Math.sin(now*.83)
 const lift=weight*(Math.sin(phase)*.142+.032*Math.sin(phase*2.14+h))
 const drift=weight*.071*Math.sin(phase*.74+h)
 return {lift,drift,phase,weight}
}
function pianoMotion(){
 if(!piano||index<0||!plans[index])return
 for(let m=21;m<=108;m++){
  let key=keys[m],data=key.userData,[a,b]=pairAt(keyEvents[m])
  let depth=Math.max(keyDepth(a),keyDepth(b))
  if(depth===0&&data.depth===0)continue
  data.depth=depth
  key.rotation.x=(data.black?.044:.034)*depth
  key.position.z=data.z-(data.black?2.42:4)*Math.sin(key.rotation.x)
  key.material.color.copy(data.rest)
  if(a&&(a.up??a.e)>t)key.material.color.lerp(a.h?purple:orange,.9)
 }
 const next=frames[index+1],u=next?smooth(1-(next.at-t)/Math.min(.32,next.at-frames[index].at)):0
 const mix=(a,b)=>a+u*(b-a)
 const now=performance.now()/1000,dt=Math.min(.1,now-lastBreath)
 lastBreath=now
 const centers=plans[index].map((x,h)=>mix(x,plans[index+1]?.[h]??x))
 ;[focus,rightX]=centers
 for(let h=0;h<2;h++){
  const cx=centers[h],dir=h?1:-1
  const breath=restingMotion(h,now,dt)
  const targets=spread.map((_,i)=>{
   const p=movingFinger(h,i,cx)
   const free=smooth((p.z-1.01)/.22)
   const flutter=breath.weight*.045*Math.sin(breath.phase*1.22+i*.66)
   p.x+=free*breath.drift
   p.y+=free*(breath.lift*.65+flutter)
   p.z+=free*(breath.lift*.49+flutter)
   return p
  })
  // Spread only airborne fingers. A fingertip on a key is an immovable anchor.
  for(let pass=0;pass<3;pass++)for(let i=1;i<5;i++){
   const left=targets[i-1],right=targets[i]
   const gap=.81-dir*(right.x-left.x)
   if(gap<=0)continue
   const a=smooth((left.z-1)/.22),b=smooth((right.z-1)/.22)
   const push=Math.min(.38,gap/Math.max(1,a+b))
   left.x-=dir*push*a;right.x+=dir*push*b
  }
  targets.forEach((p,i)=>tips[h*5+i].copy(p))
  // Move the wrist with black-key reaches, never with a hovering finger.
  const reach=Math.max(0,...targets.map(p=>smooth((p.y+.95)/1.5)*smooth((1.25-p.z)/.28)))
  const lift=wristHeight(h)
  articulate(h+1,v(cx+.1*dir+breath.drift,-7.35+reach*.46-.56*lift+.82*breath.lift,1.38+reach*.11+lift+breath.lift),targets)
 }
 const aim=view===1?focus:view===2?rightX:mix(cameraPath[index],cameraPath[index+1]??cameraPath[index])
 const delta=aim-orbit.target.x
 cam.position.x+=delta;orbit.target.x=aim;orbit.update()
}
const orange=new T.Color(L),purple=new T.Color(R)


// Analytic contact shadows keep a single render pass even on integrated GPUs.
const tips=Array.from({length:10},()=>new T.Vector3(100,100,0))
function finishKey(m,dark,n){
 const pc=n%12
 m.material.roughness=dark?.29:.42
 m.material.onBeforeCompile=s=>{
  s.uniforms.handTips={value:tips}
  s.uniforms.neighbors={value:new T.Vector2(+[1,3,6,8,10].includes((pc+11)%12),+[1,3,6,8,10].includes(pc+1))}
  s.vertexShader='varying vec3 surface;varying vec3 localKey;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   localKey=position;
   surface=(modelMatrix*vec4(position,1.)).xyz;`)
  s.fragmentShader='varying vec3 surface;varying vec3 localKey;uniform vec3 handTips[10];uniform vec2 neighbors;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float x=localKey.x, y=surface.y;
   float shade=1.;
   #ifdef EBONY
    float shine=exp(-pow(abs(x+.13)*12.,2.));
    outgoingLight+=vec3(.028,.034,.045)*shine*(.4+.6*smoothstep(-.8,3.,y));
    outgoingLight+=vec3(.062,.067,.078)*(1.-smoothstep(.0,.065,abs(y+.733)));
    shade*=.7+.3*smoothstep(-.83,-.57,y);
   #else
    float edge=1.-smoothstep(.32,.49,abs(x));
    shade*=.76+.24*edge;
    vec2 d=vec2(x+.5,.5-x);
    vec2 occlusion=neighbors*exp(-max(d-vec2(.28),vec2(0.))*9.);
    shade*=1.-dot(occlusion,vec2(.50,.34))*smoothstep(-1.16,-.74,y);
    shade*=.6+.4*smoothstep(-4.,-3.78,y);
    outgoingLight+=vec3(.12)*(1.-smoothstep(0.,.048,abs(y+3.89)));
   #endif
   shade*=1.-.36*smoothstep(2.9,4.,y);
   float shadow=0.;
   for(int i=0;i<10;i++){
    vec3 p=handTips[i];
    vec2 delta=surface.xy-p.xy-vec2(.08,-.27);
    delta.y*=.54;
    float lift=max(.0,p.z-surface.z);
    shadow=max(shadow,(1.-smoothstep(.06,.40+.32*lift,length(delta)))*(.55-.25*min(1.,lift)));
   }
   outgoingLight*=shade*(1.-shadow);
   #include <opaque_fragment>`)
 }
 if(dark)m.material.defines={...m.material.defines,EBONY:1}
}
