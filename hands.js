import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js'
import handBinary from './node_modules/@webxr-input-profiles/assets/dist/profiles/generic-hand/left.glb'
const actors=[]
let readyHands=false
const alphaControl=document.getElementById('handAlpha'),lengthControl=document.getElementById('fingerLength')
const handFade={value:.55}
let fingerScale=1
function fitFingers(actor){
 // Always resize from the rest pose. Leave the palm and key targets alone.
 for(const chain of actor.chains){
  for(const joint of chain.slice(2)){
   joint.original??=joint.pos.clone()
   joint.pos.lerpVectors(chain[1].pos,joint.original,fingerScale)
  }
 }
 actor.measure=actor.chains.map(c=>fingerRest(c,actor.origin))
}
function syncLook(save){
 handFade.value=+alphaControl.value/100
 const scale=+lengthControl.value/100
 if(scale!==fingerScale){
  fingerScale=scale
  actors.slice(1).forEach(fitFingers)
  for(const line of wristEvents)for(const event of line)event.pose=null
 }
 const status=document.getElementById('handSaved')
 for(const [control,out] of [[alphaControl,'alphaRead'],[lengthControl,'lengthRead']]){
  document.getElementById(out).textContent=control.value+'%'
  control.setAttribute('aria-valuetext',control.value+'%')
  try{
   if(save)localStorage.setItem('fretglass.'+control.id,control.value)
   status.textContent='自动保存'
  }catch{status.textContent='仅本次有效'}
 }
}
for(const control of [alphaControl,lengthControl]){
 try{
  const saved=localStorage.getItem('fretglass.'+control.id)
  if(saved!==null&&Number.isFinite(+saved))control.value=saved
 }catch{}
 control.oninput=()=>syncLook(true)
}
document.getElementById('handReset').onclick=()=>{
 alphaControl.value=alphaControl.defaultValue
 lengthControl.value=lengthControl.defaultValue
 syncLook(true)
}
syncLook(false)
let handsLoading=false
function loadPianoHands(){
 if(readyHands||handsLoading)return
 handsLoading=true
// The WebXR rest pose uses -Y along the fingers and +Z toward the little finger.
new GLTFLoader().parse(handBinary.buffer.slice(handBinary.byteOffset,handBinary.byteOffset+handBinary.length),'',g=>{
 for(let k=1;k<=2;k++){
  const obj=cloneRig(g.scene),s=43.3
  obj.scale.setScalar(s)
  obj.rotation.setFromRotationMatrix(new T.Matrix4().set(0,0,-1,0,0,-1,0,0,-1,0,0,0,0,0,0,1))
  if(k===2){const mirror=new T.Group();mirror.scale.x=-1;mirror.add(obj);world.add(mirror)}
  else world.add(obj)
  obj.updateWorldMatrix(true,true)
  let skin=obj.getObjectByProperty('isSkinnedMesh',true)
  skin.frustumCulled=false
  const material=new T.MeshPhysicalMaterial({color:0xd9dded,transparent:true,opacity:.68,roughness:.51,metalness:.04,depthWrite:true,clearcoat:.12})
  {
   // Draw only the front surface of the translucent hand. Otherwise the
   // underside of folded fingers blends over the palm as a second outline.
   const depth=skin.clone(false)
   depth.skeleton=skin.skeleton
   depth.material=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,transparent:true})
   depth.renderOrder=-2
   skin.renderOrder=-1
   skin.parent.add(depth)
   // Follow the rig's finger weights so the opacity transition moves with the hand.
   const geo=skin.geometry
   if(!geo.hasAttribute('fingerCover')){
    const {skinIndex,skinWeight}=geo.attributes
    const fingers=skin.skeleton.bones.map(b=>b.name.includes('phalanx')||b.name.endsWith('tip'))
    const cover=new Float32Array(skinIndex.count)
    for(let j=0;j<cover.length;j++)for(let c=0;c<4;c++){
     if(fingers[skinIndex.getComponent(j,c)])cover[j]+=skinWeight.getComponent(j,c)
    }
    geo.setAttribute('fingerCover',new T.BufferAttribute(cover,1))
   }
   material.color.setHex(0xd6e1f2)
   material.clearcoat=.03
   material.roughness=.72
   material.onBeforeCompile=shader=>{
    // Elevation shading stays attached to the moving joints, not screen pixels.
    shader.vertexShader='attribute float fingerCover; varying float fingerMask; varying float handHeight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     fingerMask=fingerCover;
     handHeight=(modelMatrix*vec4(transformed,1.)).z;`)
    shader.uniforms.handFade=handFade
    shader.fragmentShader='uniform float handFade; varying float fingerMask; varying float handHeight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     float facing=clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
     float rim=pow(1.-facing,2.3);
     float arch=smoothstep(.65,2.95,handHeight);
     vec3 tint=mix(vec3(.66,.75,.88),vec3(.85,.93,1.),arch);
     outgoingLight=outgoingLight*tint+rim*vec3(.45,.65,.82);
     float base=.445+.095*smoothstep(.0,.92,fingerMask)+.32*rim+.025*arch;
     diffuseColor.a=handFade<.55?mix(1.,base,handFade/.55):base*(1.-handFade)/.45;
     #include <opaque_fragment>`)
   }
  }
  skin.material=material
  const wrist=obj.getObjectByName('wrist')
  const chains=['thumb','index-finger','middle-finger','ring-finger','pinky-finger'].map(prefix=>{
   const list=['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']
    .map(suffix=>obj.getObjectByName(prefix+'-'+suffix)).filter(Boolean)
   return list.map(b=>({b,pos:b.getWorldPosition(v()),rest:b.quaternion.clone()}))
  })
  actors[k]={obj,wrist,chains,baseRotation:obj.quaternion.clone(),origin:wrist.getWorldPosition(v()),prev:null}
  fitFingers(actors[k])
 }
 if(piano)for(const key of Object.values(keys))key.material.color.copy(key.userData.rest)
 readyHands=true
 if(piano&&index>=0)update(true)
},e=>{handsLoading=false;ui.status.textContent='手部模型加载失败 '+e.message})
}
function articulate(k,want,targets,weights,roll=0){
 const actor=actors[k]
 if(!actor)return
 const {obj,wrist,chains,origin}=actor
 const mirror=k===2?-1:1
 
 if(!weights)weights=targets.map((p,i)=>+(i!==0&&p.z<1))
 placeWrist(actor,want,targets,weights)
 // Rotate about the wrist in world space. The right rig is mirrored, and
 // contact targets stay in keyboard coordinates as the palm rotates.
 const axis=v(0,1,0)
 obj.quaternion.copy(actor.baseRotation)
 if(roll)obj.rotateOnWorldAxis(axis,mirror*roll)
 obj.position.copy(want).sub(roll?origin.clone().applyAxisAngle(axis,roll):origin);obj.position.x*=mirror
 obj.updateWorldMatrix(true,true)
 const paths=actor.measure.map((measure,i)=>{
  const root=want.clone().add(roll?measure.offset.clone().applyAxisAngle(axis,roll):measure.offset)
  return jointPath(k,i,root,targets[i],measure)
 })
 clearKnuckles(paths)
 for(let i=0;i<5;i++){
  const joints=chains[i],points=paths[i]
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
 actors.forEach(({obj},k)=>obj.visible=handFade.value<1&&!(k===1&&rightHandDemo()))
 if(readyHands&&piano)pianoMotion()
}

