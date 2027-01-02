import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const spread=[-1.88,-.8,.05,.86,1.69]
const smooth=u=>{u=T.MathUtils.clamp(u,0,1);return u*u*(3-2*u)}
let plans=[],travel=[],keyEvents=[],keyRanges=[]
// White-key centres run from -26 (A0) to 25 (C8), half a key left of the origin.
const pianoCenter=-.5,whiteKeyCount=52
function keyboard(){
 const white=new RoundedBoxGeometry(.973,8,.76,2,.055)
 const black=new RoundedBoxGeometry(.59,4.85,.64,2,.075)
 const glowTex=(()=>{
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64)
  grad.addColorStop(0,'rgba(205,255,238,1)');grad.addColorStop(.3,'rgba(92,255,196,.78)')
  grad.addColorStop(.62,'rgba(42,236,170,.26)');grad.addColorStop(1,'rgba(30,220,150,0)')
  g.fillStyle=grad;g.fillRect(0,0,128,128)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
 })()
 box(base,0x171419,pianoCenter,-.45,-.72,54,10.5,.65)
 box(base,0x28191e,pianoCenter,4.7,.15,54,1,.95)
 box(base,0xa42e2e,pianoCenter,4.09,.4,53,.14,.14)
 let x=pianoCenter-(whiteKeyCount-1)/2
 for(let n=21;n<=108;n++){
  const dark=[1,3,6,8,10].includes(n%12),z=dark?.59:0
 const m=keys[n]=mesh(base,dark?black:white,dark?0x12151d:0xf6f2e9,dark?x-.5:x,dark?1.58:0,z)
 m.userData={black:dark,rest:m.material.color.clone(),z}
 finishKey(m,dark,n)
 // Green halo sprite: only shown while a chord-tone key is actually struck.
 const glow=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:0x7cffd2,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,depthTest:false}))
 glow.position.set(0,3.1,.82);glow.scale.set(1.35,2.3,1);glow.visible=false
 m.material.emissive=new T.Color(0x2bffa8);m.material.emissiveIntensity=0
 m.add(glow);m.userData.glow=glow
 if(!dark)x++
 }
}
// Plan both forearms before deciding on finger numbers. A lone note allows
// several possible hand centres; use this freedom to bridge the next leap.
function practiceSeats(){
 const seats=new Map()
 for(const h of [0,1]){
  const knots=[]
  for(const f of frames){
   const xs=f.hit.filter(n=>n.h===h&&keys[n.m]).map(n=>keys[n.m].position.x)
   if(!xs.length)continue
   const lo=Math.min(...xs),hi=Math.max(...xs),mid=(lo+hi)/2
   const slack=Math.max(0,Math.min(2.16,2.81-(hi-lo)/2))
   knots.push({f,mid,x:mid,slack})
  }
  for(let pass=0;pass<5;pass++){
   for(const [i,k] of knots.entries()){
    const a=knots[i-1],b=knots[i+1]
    const wa=a?1/Math.max(.08,k.f.at-a.f.at):0
    const wb=b?1/Math.max(.08,b.f.at-k.f.at):0
    const x=(k.mid+wa*(a?.x??0)+wb*(b?.x??0))/(1+wa+wb)
    k.x=T.MathUtils.clamp(x,k.mid-k.slack,k.mid+k.slack)
   }
  }
  for(const k of knots){
   if(!seats.has(k.f))seats.set(k.f,[])
   seats.get(k.f)[h]=k.x
  }
 }
 return seats
}
function assignFingers(seats){
 // Optimize ordered finger combinations for each hand, retaining held notes when possible.
 for(let h=0;h<2;h++){
  const sign=h?1:-1
  let center,held=[];const recent=new Map()
  for(const [fi,f] of frames.entries()){
   const group=f.hit.filter(n=>n.h===h&&keys[n.m]).sort((a,b)=>sign*(a.m-b.m))
   if(!group.length)continue
   const seat=seats?.get(f)?.[h]
   held=held.filter(n=>(n.touch??n.e)>f.at+.035&&!group.some(k=>k.m===n.m))
   const nearby=frames.slice(fi+1,fi+4).filter(q=>q.at-f.at<.16).flatMap(q=>q.hit).find(n=>n.h===h&&keys[n.m])
   const phrase=frames.slice(fi,fi+6).filter(q=>q.at-f.at<.85).flatMap(q=>q.hit).concat(held).filter(n=>n.h===h).map(n=>n.m*sign)
   const lo=Math.min(...phrase),hi=Math.max(...phrase)
   let best=Infinity,choice=[]
   function choose(a,start){
    if(a.length<Math.min(5,group.length)){
     for(let i=start;i<=5-(Math.min(5,group.length)-a.length);i++)choose([...a,i],i+1)
     return
    }
    let offsets=a.map((i,j)=>keys[group[j].m].position.x-sign*spread[i])
    const mean=offsets.reduce((s,x)=>s+x,0)/a.length
    let cost=offsets.reduce((s,x)=>s+(x-mean)**2,0)+.35*(mean-(center??mean))**2
    if(seat!=null){
     cost+=2*(mean-seat)**2
     for(const offset of offsets)cost+=6*Math.max(0,Math.abs(offset-seat)-1.7)**2
    }
    a.forEach((i,j)=>{
     if(keys[group[j].m].userData.black&&(i===0||i===4))cost+=.52
     if(hi-lo>=10&&hi-lo<=13)cost+=1.8*(i-4*((group[j].m*sign-lo)/(hi-lo))**(teaching?1.32:1))**2
     if(classic()&&group[j].suggested)cost+=1.5*Math.abs(i+1-group[j].suggested)
     cost+=.05*Math.abs(i-2)
     if(nearby&&group.length===1&&Math.abs(nearby.m-group[j].m)>=8){
      cost+=3.2*Math.abs(i-((nearby.m-group[j].m)*sign>0?0:4))
     }
     // Keep the same finger on a repeated key unless the voicing requires a change.
     const last=recent.get(group[j].m)
     if(last&&f.at-last.t<1.25&&last.finger!==i+1)cost+=1.25
     for(const n of held)if((i+1-n.finger)*(group[j].m-n.m)*sign<=0)cost+=4
    })
    if(cost<best){best=cost;choice=a}
   }
   choose([],0)
   // Only use explicit finger numbers from the selected performance.
   if((classic()?.camera||isGenshin())&&group.every(n=>n.demoFinger))choice=group.map(n=>n.demoFinger-1)
   if(choice.length!==group.length)throw Error('手型超限，请先重新分手或减音')
   group.forEach((n,i)=>n.finger=choice[i]+1)
   for(const n of group)if(n.finger)recent.set(n.m,n)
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
 const seats=classic()?.take?.layout?practiceSeats():null
 assignFingers(seats)
 travel=[Array.from({length:5},()=>[]),Array.from({length:5},()=>[])]
 keyEvents=Array.from({length:109},()=>[])
 let active=[],centers=[null,null]
 plans=frames.map(f=>{
  active=active.filter(n=>{
   if((n.touch??n.e)<=f.at)return false
   if(f.hit.some(k=>k.m===n.m||seats&&k.h===n.h||k.h===n.h&&(k.finger===n.finger||Math.abs(k.m-n.m)>13))){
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
   if(played.length)centers[h]=seats?.get(f)?.[h]??played.reduce((a,n)=>a+keys[n.m].position.x-(h?1:-1)*spread[n.finger-1],0)/played.length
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
   events.push({frame:f,t:f.at,roll:hit[0].roll||0,x:plans[i][h],release:Math.max(...hit.map(n=>n.touch??n.e)),
    press:.095+.15*strength+.025*Math.min(3,hit.length-1),
    lift:(.14+Math.min(.39,distance*.088))*smooth((f.at-(last?.t??0))/.35)})
  })
  // Keep the forearm centred over a repeating figure. Individual fingers
  // and the rocking palm reach neighbouring keys without lateral jumps.
  for(let i=0;i<events.length;){
   if(!events[i].roll){i++;continue}
   let j=i,total=0
   while(events[j]?.roll)total+=events[j++].x
   const middle=total/(j-i)
   for(;i<j;i++)events[i].x=middle+.12*(events[i].x-middle)
  }
  return events
 })
 // Use one range per view for the entire score, independent of wrist animation.
 keyRanges=[null,0,1].map(hand=>{
  let lo=Infinity,hi=-Infinity
  for(const notes of keyEvents)for(const n of notes){
   if(hand!==null&&n.h!==hand)continue
   const x=keys[n.m].position.x
   lo=Math.min(lo,x);hi=Math.max(hi,x)
  }
  return hi>=lo?{center:(lo+hi)/2,width:hi-lo+5}:null
 })
 for(const line of travel.flat())for(let i=0;i<line.length;i++){
  const n=line[i],next=line[i+1]
  n.up=Math.min(n.touch??n.e,n.release??Infinity,next?next.t-Math.min(.115,(next.t-n.t)*.38):Infinity)
  // Leave travel time before a leap even when a different finger plays next.
  const events=wristEvents[n.h]
  const e=events.find(q=>q.t>n.t)
  if(e){
   const distance=Math.abs(e.x-keys[n.m].position.x+(n.h?1:-1)*spread[n.finger-1])
   if(seats&&distance>1.6)n.up=Math.min(n.up,e.t-Math.min(.51,.11+.032*distance,.81*(e.t-n.t)))
   else if(distance>2.4)n.up=Math.min(n.up,e.t-Math.min(.42,.045+.025*distance,.65*(e.t-n.t)))
  }
  if(e&&e.frame.hit.some(q=>q.h===n.h&&q.finger!==n.finger)){
   const repeated=e.frame.hit.some(q=>q.h===n.h&&q.m===n.m)
   const limit=Math.min(.11,(e.t-n.t)*.37)
   const crosses=isGenshin()&&e.frame.hit.some(q=>q.h===n.h&&(q.finger-n.finger)*(q.m-n.m)*(n.h?1:-1)<0)
   if(crosses||repeated||e.frame.hit.filter(q=>q.h===n.h).length>1)n.up=Math.min(n.up,e.t-limit)
  }
  n.up=Math.max(n.t+.008,n.up)
 }
}
function wristPath(h){
 const restY=-7.85-2.6*(fingerScale-1)
 const [a,b]=pairAt(wristEvents[h])
 function knot(event){
  if(event.pose)return event.pose
  const targets=Array(5),weights=Array(5).fill(0)
  for(const n of event.frame.ns){
   if(n.h!==h||!n.finger||n.up<=event.t)continue
   const i=n.finger-1
   targets[i]=keyTarget(n,i,1);weights[i]=1
  }
  event.pose=v(event.x+(h?1:-1)*.1,restY,1.91)
  placeWrist(actors[h+1],event.pose,targets,weights)
  return event.pose
 }
 if(!a&&!b)return v(h?6:-6,restY,1.91)
 if(!a||!b)return knot(a||b).clone()
 const p=knot(a),q=knot(b)
 const span=classic()?.take?.layout?
  Math.min(.86*(b.t-a.t),.68,.21+.043*p.distanceTo(q)):
  Math.min(b.t-a.t,.48,.17+.024*p.distanceTo(q))
 return p.clone().lerp(q,smooth(1-(b.t-t)/span))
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
function keyTarget(n,i,depth=keyDepth(n)){
 const m=keys[n.m],dark=m.userData.black
 return v(m.position.x,dark?(i===0?-.34:i===4?.05:.54):(teaching?[-2.54,-1.23,-1.12,-1.29,-1.85]:[-2.04,-1.26,-1.16,-1.28,-1.56])[i],(dark?.99:.46)-depth*(dark?.13:.21))
}
function hoveringTarget(h,i,root,measure,breath){
 const dir=h?1:-1
 // Relaxed arc over adjacent keys. Move with the palm into the black keys.
 const target=root.clone()
 target.x+=dir*[-.56,-.04,.03,.26,.56][i]
 target.y+=[1.42,2.66,2.91,2.82,2.33][i]
 const aboveBlack=smooth((target.y+1.48)/.65)
 target.z=.77+.53*aboveBlack+.25*breath.lift+.035*breath.weight*Math.sin(breath.phase+i*.45)
 return target
}
// Alternating forearm rotation in the teacher's trill and cadenza.
// Interpolate on score time, so pausing, seeking and half speed agree.
function wristRoll(h){
 const [a,b]=pairAt(wristEvents[h])
 if(!a?.roll&&!b?.roll)return 0
 const out=a?.roll||0,into=b?.roll||0
 const window=Math.min(.18,(b?.t??Infinity)-(a?.t??-Infinity))
 const phase=out?smooth((t-a.t)/window):smooth(1-(b.t-t)/window)
 return .105*(out+(into-out)*phase)
}
function handPose(h,wrist,breath){
 const actor=actors[h+1]
 const weights=[],targets=[],pre=[],roll=wristRoll(h)
 wrist.x+=breath.drift;wrist.y+=.72*breath.lift
 wrist.z+=breath.lift+wristHeight(h)
 for(let i=0;i<5;i++){
  const [a,b]=pairAt(travel[h][i])
  const gap=a&&b?Math.max(.001,b.t-a.up):Infinity
  const from=a?1-smooth((t-a.up)/Math.min(.096,gap*.48)):0
  const to=b?smooth(1-(b.t-t)/Math.min(.143,gap*.52)):0
  weights[i]=from+to
  const note=from>0?a:to>0?b:null
  targets[i]=note?keyTarget(note,i):null
  pre[i]=1-(1-weights[i])**(1/9)
 }
 // During a move the wrist already follows the score. Pulling it towards
 // the previous note until the last frame causes a visible snap.
 if(classic()?.take?.layout)for(let i=0;i<5;i++)pre[i]=smooth((weights[i]-.78)/.22)
 placeWrist(actor,wrist,targets,pre)
 for(let i=0;i<5;i++){
  const measure=actor.measure[i],root=wrist.clone().add(measure.offset)
  const rest=hoveringTarget(h,i,root,measure,breath)
  const [last,next]=pairAt(travel[h][i])
  // Keep a repeated chord under the pads during the release.
  if(last&&next&&last.m===next.m&&next.t-last.up<1.4){
   const key=keyTarget(next,i,0)
   key.z+=.32
   const reach=key.distanceTo(root)/measure.reach
   rest.lerp(key,smooth((1.08-reach)/.14))
  }
  // A raised palm moves the free fingers with it. A fixed key-front cap
  // would put their tips behind the knuckles during black-key octaves.
  if(i>=1&&i<=3){
   rest.x+=(h?1:-1)*[0,-.14,.01,.12][i]
   rest.z=Math.max(rest.z,root.z-.78)
   rest.y=root.y+measure.reach*[0,.685,.71,.665][i]
  }else rest.y=Math.min(rest.y,(i===0?-2.15:-1.6)+smooth((wrist.y+7.6)/1.8)*1.35)
  if(roll)rest.z-=roll*measure.offset.x
  const amount=weights[i]
  if(amount===0)targets[i]=rest
  else if(amount<1){
   targets[i].lerp(rest,1-amount)
   targets[i].z+=.29*Math.sin(Math.PI*amount)
  }
 }
 return {wrist,targets,weights,roll}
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
const colorButton=document.getElementById('keyColorToggle')
let hideKeyColors=localStorage.getItem('hideKeyColors')==='1'
function paintColorButton(){
 colorButton.textContent=hideKeyColors?'恢复琴键颜色':'隐藏全部键色'
 colorButton.setAttribute('aria-pressed',String(hideKeyColors))
}
paintColorButton()
colorButton.onclick=()=>{
 hideKeyColors=!hideKeyColors
 paintColorButton()
 localStorage.setItem('hideKeyColors',hideKeyColors?'1':'0')
}
// 内音绿光开关：命中和弦内音时按键上方冒绿光；关掉后只看橙/紫手位分配。
const glowButton=document.getElementById('glowToggle')
let chordGlow=localStorage.getItem('chordGlow')!=='0'
function paintGlowButton(){
 glowButton.textContent=chordGlow?'内音绿光':'内音绿光 关'
 glowButton.setAttribute('aria-pressed',String(chordGlow))
}
paintGlowButton()
glowButton.onclick=()=>{
 chordGlow=!chordGlow
 paintGlowButton()
 localStorage.setItem('chordGlow',chordGlow?'1':'0')
 if(!chordGlow)for(const m in keys){const d=keys[m].userData;if(d.glow)d.glow.visible=false;keys[m].material.emissiveIntensity=0}
}
function pianoMotion(){
 if(!piano||index<0||!plans[index])return
 // Pitch ranges can cross hands. Filter by hand only in hand-listening mode.
 const side=pitchMode?null:heardHand
 const toneKeys=new Set(!learn.on&&chordGlow&&side===null?chordToneKeysAt(t):[])
 // 解决点：被解决和弦出现期间，参与解决的谱面音持续冒绿光（叠加在打击闪光之上）。
 const resSet=new Set(window.__fretResolveKeys||[])
 for(let m=21;m<=108;m++){
  let key=keys[m],data=key.userData,[a,b]=pairAt(keyEvents[m])
  let depth=Math.max(keyDepth(a),keyDepth(b))
  if(depth||data.depth){
   data.depth=depth
   key.rotation.x=(data.black?.044:.034)*depth
   key.position.z=data.z-(data.black?2.42:4)*Math.sin(key.rotation.x)
  }
  if(!learn.on){
   key.material.color.copy(data.rest)
   key.material.emissiveIntensity=0
   if(data.glow)data.glow.visible=false
   const active=a&&(side===null||side===a.h)&&(a.up??a.e)>t
   if(!hideKeyColors&&active)key.material.color.lerp(a.h?purple:orange,.9)
   // 命中内音：琴身颜色完全不动（橙/紫一目了然），只在琴键顶端冒出绿光晕（随余音衰减、略微上飘）。
   if(chordGlow&&active&&toneKeys.has(m)){
    const age=Math.max(0,t-a.t),k=Math.exp(-age/.42),strike=Math.min(1,k*1.3)
    if(data.glow){
     data.glow.visible=true;data.glow.material.opacity=strike
     const grow=1-k;data.glow.scale.set(1.35+grow*1.3,2.3+grow*1.9,1)
    }
   }else if(chordGlow&&resSet.has(m)&&data.glow){
    data.glow.visible=true;data.glow.material.opacity=.45;data.glow.scale.set(1.35,2.3,1)
   }
  }else{
   key.material.emissiveIntensity=0
   if(data.glow)data.glow.visible=false
  }
 }
 const now=performance.now()/1000,dt=Math.min(.1,now-lastBreath)
 lastBreath=now
 const wrists=[wristPath(0),wristPath(1)]
 const separation=rightHandDemo()?0:Math.max(0,(5.58-(wrists[1].x-wrists[0].x))/2)
 wrists[0].x-=separation;wrists[1].x+=separation
 const poses=wrists.map((w,h)=>handPose(h,w,restingMotion(h,now,dt)))
 spreadTips(rightHandDemo()?[{...poses[1],side:1}]:poses)
 if(classic()?.take?.layout)relaxUnused(poses)
 for(const [h,{wrist,weights,targets,roll}] of poses.entries()){
  articulate(h+1,wrist,targets,weights.map(x=>+(x>=.99999)),roll)
  targets.forEach((p,i)=>h===0&&rightHandDemo()?tips[i].set(100,100,0):tips[h*5+i].copy(p))
 }

}
const orange=new T.Color(L),purple=new T.Color(R)
// Debug hook: which keys are currently glowing as struck chord tones.
window.__fretGlow=()=>Object.entries(keys).filter(([,k])=>(k.material.emissiveIntensity||0)>.02||k.userData.glow?.visible).map(([m,k])=>({m:+m,intensity:+(k.material.emissiveIntensity||0).toFixed(2),glow:k.userData.glow?.visible?+(k.userData.glow.material.opacity||0).toFixed(2):0}))


// Analytic contact shadows keep a single render pass even on integrated GPUs.
const tips=Array.from({length:10},()=>new T.Vector3(100,100,0))
function finishKey(m,dark,n){
 const pc=n%12
 m.material.roughness=dark?.29:.42
 m.material.onBeforeCompile=s=>{
  s.uniforms.handTips={value:tips}
  s.uniforms.handFade=handFade
  s.uniforms.neighbors={value:new T.Vector2(+[1,3,6,8,10].includes((pc+11)%12),+[1,3,6,8,10].includes(pc+1))}
  s.vertexShader='varying vec3 surface;varying vec3 localKey;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   localKey=position;
   surface=(modelMatrix*vec4(position,1.)).xyz;`)
  s.fragmentShader='varying vec3 surface;varying vec3 localKey;uniform float handFade;uniform vec3 handTips[10];uniform vec2 neighbors;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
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
   outgoingLight*=shade*(1.-shadow*min(1.,(1.-handFade)/.45));
   #include <opaque_fragment>`)
 }
 if(dark)m.material.defines={...m.material.defines,EBONY:1}
}

// Free fingers stay above the palm's own keys. When two hands share the
// middle register, lift the idle pad rather than pushing it out sideways.
function relaxUnused(poses){
 for(const [h,{wrist,targets,weights}] of poses.entries()){
  for(const [i,p] of targets.entries()){
   const free=1-weights[i]
   if(free<=0)continue
   const {offset,reach}=actors[h+1].measure[i],root=wrist.clone().add(offset)
   const edge=reach*(i===0?.58:.43)
   p.x+=free*(T.MathUtils.clamp(p.x,root.x-edge,root.x+edge)-p.x)
   p.y+=free*Math.max(0,root.y+reach*.52-p.y)
  }
 }
 for(let i=0;i<5;i++)for(let j=0;j<5;j++){
  const a=poses[0],b=poses[1],u=a.targets[i],v=b.targets[j]
  const gap=Math.hypot(u.x-v.x,u.y-v.y)
  if(gap>.94)continue
  const sign=a.weights[i]<b.weights[j]?1:-1
  const free=1-(sign>0?a.weights[i]:b.weights[j])
  const diff=Math.sqrt(.94**2-gap**2)
  const pad=sign>0?u:v
  pad.z+=free*Math.max(0,diff-sign*(u.z-v.z))
 }
}
