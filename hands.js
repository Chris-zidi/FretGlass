import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js'
import handBinary from './node_modules/@webxr-input-profiles/assets/dist/profiles/generic-hand/left.glb'
const actors=[]
let readyHands=false
// The WebXR rest pose uses -Y along the fingers and +Z toward the little finger.
new GLTFLoader().parse(handBinary.buffer.slice(handBinary.byteOffset,handBinary.byteOffset+handBinary.length),'',g=>{
 for(let k=0;k<3;k++){
  const obj=cloneRig(g.scene),keyboard=k>0,s=keyboard?42:54
  obj.scale.setScalar(s)
  obj.rotation.setFromRotationMatrix(new T.Matrix4().set(0,0,keyboard?-1:1,0,0,-1,0,0,keyboard?-1:1,0,0,0,0,0,0,1))
  if(k===2){const mirror=new T.Group();mirror.scale.x=-1;mirror.add(obj);world.add(mirror)}
  else world.add(obj)
  obj.updateWorldMatrix(true,true)
  let skin=obj.getObjectByProperty('isSkinnedMesh',true)
  skin.frustumCulled=false
  const material=new T.MeshPhysicalMaterial({color:0xd9dded,transparent:true,opacity:.68,roughness:.51,metalness:.04,depthWrite:true,clearcoat:.12})
  material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float edge = pow(1.0 - abs(dot(normalize(vViewPosition),normal)), 2.2);
    outgoingLight = outgoingLight * vec3(.76,.83,.94) + edge * vec3(.52,.76,.95);
    diffuseColor.a = .51 + edge*.44;
    #include <opaque_fragment>`)
  }
  skin.material=material
  const wrist=obj.getObjectByName('wrist')
  const chains=['thumb','index-finger','middle-finger','ring-finger','pinky-finger'].map(prefix=>{
   const list=['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']
    .map(suffix=>obj.getObjectByName(prefix+'-'+suffix)).filter(Boolean)
   return list.map(b=>({b,pos:b.getWorldPosition(v()),rest:b.quaternion.clone()}))
  })
  actors.push({obj,wrist,chains,origin:wrist.getWorldPosition(v()),prev:null})
 }
 readyHands=true
 if(index>=0){makeRig();update(true)}
},e=>{ui.status.textContent='手部模型加载失败 '+e.message})
function articulate(k,want,targets){
 const actor=actors[k]
 if(!actor)return
 const {obj,wrist,chains,origin}=actor
 const mirror=k===2?-1:1
 
 const prev=actor.prev
 if(prev&&playing&&t>=prev.t&&t-prev.t<.15)want.lerp(prev.point,Math.exp(-(t-prev.t)*22))
 actor.prev={point:want.clone(),t}
 obj.position.copy(want).sub(origin);obj.position.x*=mirror
 obj.updateWorldMatrix(true,true)
 for(let i=0;i<5;i++){
  const joints=chains[i],end=targets[i].clone();
  const root=joints[1].pos.clone().sub(origin).add(want)
  const thumb=i===0
  const arc=thumb?.46:k?.86:1.64
  const points=[root]
  if(!thumb){
   let a=root.clone().lerp(end,.44),b=root.clone().lerp(end,.8)
   a.z+=arc;b.z+=arc*.67
   a.y+=k?.27:.54;b.y+=k?.38:.56
   a.x+=(i-2.5)*(k?-.13:.14)
   points.push(a,b)
  }else points.push(root.clone().lerp(end,.57).add(v(k?.33:-.45,.14,k?.33:-.35)))
  points.push(end)
  // Aim each joint in parent space; retain the mesh's rest twist.
  for(let j=1;j<joints.length;j++){
   const {b,rest}=joints[j],parent=b.parent
   const local=parent.worldToLocal(points[j-1].clone())
   b.position.copy(local);b.quaternion.copy(rest)
   if(j<joints.length-1){
    const dir=parent.worldToLocal(points[j].clone()).sub(local).normalize()
    const initial=joints[j+1].pos.clone().sub(joints[j].pos).normalize()
    const ref=initial.transformDirection(parent.matrixWorld.clone().invert())
    b.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(ref,dir))
   }
   b.updateWorldMatrix(false,false)
  }
 }
}
function presentHands(){
 actors.forEach(({obj},k)=>obj.visible=piano?k>0:k===0)
 if(!readyHands||!piano||index<0)return
 for(let h=0;h<2;h++){
  const sign=h?1:-1,targets=[],ns=frames[index].ns.filter(n=>n.h===h&&n.e>t&&keys[n.m])
  const center=h?rightX:focus
  for(let i=0;i<5;i++){
   let n=ns.find(n=>n.finger===i+1)
   const next=frames[index+1],future=next?.hit.find(n=>n.h===h&&n.finger===i+1&&keys[n.m])
   function keyPoint(n){const key=keys[n.m];return v(key.position.x,key.userData.black?.63:-1.8,key.userData.black?.94:.45)}
   let p=n?keyPoint(n):v(center+sign*[-2.16,-.92,0,.92,1.77][i],[-3,-1.47,-1.1,-1.68,-2.28][i],1.23)
   if(!n&&future&&playing){let u=T.MathUtils.clamp(1-(next.at-t)/.16,0,1);p.lerp(keyPoint(future),u*u*(3-2*u));p.z+=.39*Math.sin(u*Math.PI)}
   targets.push(p)
  }
  articulate(h+1,v(center+.12*sign,-6.88,1.53),targets)
 }
}


