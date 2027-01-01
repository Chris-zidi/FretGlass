// Use the imported rig's rest lengths, in world units. The last two links
// flex together; the wrist moves before any limited finger extension.
function fingerRest(chain,origin){
 const lengths=chain.slice(2).map((j,i)=>j.pos.distanceTo(chain[i+1].pos))
 return {offset:chain[1].pos.clone().sub(origin),lengths,reach:lengths.reduce((a,b)=>a+b)}
}
function placeWrist(actor,wrist,targets,weights){
 actor.measure??=actor.chains.map(chain=>fingerRest(chain,actor.origin))
 for(let pass=0;pass<9;pass++)for(let i=0;i<5;i++){
  if(!weights[i])continue
  const {offset,reach}=actor.measure[i]
  const delta=targets[i].clone().sub(offset).sub(wrist)
  const d=delta.length()
  if(d>reach*.994)wrist.addScaledVector(delta,(1-reach*.994/d)*weights[i])
  // For a white-key thumb under a black-key chord, the palm may be too
  // close to the pad. Give both thumb bones enough room to bend.
  if(i===0&&targets[i].z<.6){
   const min=Math.abs(2*actor.measure[i].lengths[0]-reach)+.035
   const dy=Math.sqrt(Math.max(0,min*min-delta.x**2-delta.z**2))
   if(dy>0&&delta.y<dy)wrist.y-=(dy-delta.y)*weights[i]
  }
 }
}
function jointPath(k,i,root,tip,measure){
 const {lengths,reach}=measure
 const axis=tip.clone().sub(root)
 const distance=Math.max(.001,axis.length())
 axis.normalize()
 const scale=T.MathUtils.clamp(distance/reach,.995,1.065)
 const a=lengths[0]*scale,b=reach*scale-a
 const d=T.MathUtils.clamp(distance,Math.abs(a-b)+.001,a+b-.00001)
 tip.copy(root).addScaledVector(axis,d)
 // Split piano flexion between both joints instead of a single hinge.
 const curved=k>0&&i>=1&&i<=3&&lengths.length===3
 const distal=curved?Math.min(.48,1.15*Math.sqrt(Math.max(0,1-d/(a+b)))):0
 const tail=curved?Math.sqrt(b*b-2*lengths[1]*lengths[2]*scale*scale*(1-Math.cos(distal))):b
 const x=(d*d+a*a-tail*tail)/(2*d)
 const pole=i===0?v(k?0:-1,.12,k?1:-.5):v(0,-axis.z,Math.max(.1,axis.y))
 pole.addScaledVector(axis,-pole.dot(axis)).normalize()
 const pivot=root.clone().addScaledVector(axis,x).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-x*x)))
 const result=[root,pivot]
 if(curved){
  const u=lengths[1]*scale,w=lengths[2]*scale
  const mid=(tail*tail+u*u-w*w)/(2*tail)
  const ray=tip.clone().sub(pivot).normalize()
  const up=axis.clone().multiplyScalar(-ray.dot(pole)).addScaledVector(pole,ray.dot(axis))
  result.push(pivot.clone().addScaledVector(ray,mid).addScaledVector(up,Math.sqrt(Math.max(0,u*u-mid*mid))))
 }else if(lengths.length===3)result.push(pivot.clone().lerp(tip,lengths[1]*scale/b))
 result.push(tip.clone())
 return result
}
function spreadTips(poses){
 const all=poses.flatMap(({targets,weights,side},h)=>targets.map((p,i)=>({p,i,h:side??h,free:1-weights[i]**(side==null?14:6)})))
 for(let pass=0;pass<6;pass++)for(let j=1;j<all.length;j++)for(let i=0;i<j;i++){
  const a=all[i],b=all[j],mass=a.free+b.free
  if(!mass)continue
  const sign=a.h===b.h?(a.h?1:-1):1
  const dy=a.p.y-b.p.y,dz=a.p.z-b.p.z
  const gap=a.h===b.h?.98:Math.sqrt(Math.max(0,.93**2-.22*dy*dy-.3*dz*dz))
  if(!gap)continue
  const overlap=gap-sign*(b.p.x-a.p.x)
  if(overlap<=0)continue
  const shift=Math.min(poses.length===2?.7:.34,overlap/Math.max(1,mass))*sign
  a.p.x-=a.free*shift;b.p.x+=b.free*shift
 }
}
// Rotate a bent finger about the base-to-tip line, preserving every link length.
function clearKnuckles(paths){
 const axis=v(),arm=v(),tangent=v(),delta=v()
 for(let pass=0;pass<5;pass++){
  let changed=false
  for(let i=0;i<paths.length;i++){
   const p=paths[i]
   axis.subVectors(p.at(-1),p[0]).normalize()
   let turn=0
   for(let j=1;j<p.length-1;j++){
    tangent.crossVectors(axis,arm.subVectors(p[j],p[0]))
    for(let k=0;k<paths.length;k++){
     if(i===k)continue
     const q=paths[k]
     for(let n=1;n<q.length;n++){
      delta.subVectors(p[j],q[n])
      const d=delta.length()
      if(d>=.79||d<.001)continue
      const slope=delta.dot(tangent)/d
      turn+=(.79-d)*slope/(.08+slope*slope)
     }
    }
   }
   if(Math.abs(turn)<.0001)continue
   changed=true
   for(let j=1;j<p.length-1;j++)p[j].sub(p[0]).applyAxisAngle(axis,T.MathUtils.clamp(turn,-.15,.15)).add(p[0])
  }
  if(!changed)break
 }
}
