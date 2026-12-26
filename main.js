import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {importer} from '@coderline/alphatab'
import {Midi} from '@tonejs/midi'
const $=id=>document.getElementById(id), ui=Object.fromEntries([...document.querySelectorAll('[id]')].map(e=>[e.id,e]))
// Every layout (desktop + tablet + phone): keep the tempo strip beside the playback progress bar.
const coarseTouch=matchMedia('(hover:none) and (pointer:coarse)').matches
ui.seek.before(document.querySelector('.tempo'))
const group=document.createElement('div');group.id='seekGroup'
ui.seek.before(group);group.append(ui.seek)
if(coarseTouch){
 // Tablets/phones: small ±3 s step buttons flanking the progress bar, sound hand-isolation switch (听双手/只听左手/只听右手) right of it, and the practice controls on their own row.
 for(const [id,label,text,side] of [['seekBack','后退 3 秒','−3s','before'],['seekFwd','前进 3 秒','+3s','after']]){
  const btn=document.createElement('button')
  btn.type='button';btn.id=id;btn.textContent=text;btn.title=label;btn.setAttribute('aria-label',label)
  ui.seek[side](btn)
 }
 group.after(ui.listenHands)
 // Force the practice row (tempo + seek buttons + sound hand switch) onto its own line without affecting desktop.
 const rowBreak=document.createElement('i')
 rowBreak.className='navBreak';rowBreak.setAttribute('aria-hidden','true')
 ui.clear.after(rowBreak)
}
const {scene,mode,track,strip,seek,play}=ui
const world=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.1,400),r=new T.WebGLRenderer({antialias:true,alpha:true})
scene.append(r.domElement)
r.setPixelRatio(Math.min(devicePixelRatio,1.5))
// The model is locked: no orbit, zoom or pan, so a stray touch cannot shift the framing.
const orbit=new OrbitControls(cam,r.domElement)
orbit.enabled=false
world.add(new T.HemisphereLight(0xffffff,0x738498,2))
const light=new T.DirectionalLight(0xffffff,2);light.position.set(-2,6,9);world.add(light)
const base=new T.Group(),moving=new T.Group();world.add(base,moving)
const L=0xff9842,R=0xa06afa,M=0x60ebce
function mesh(g,geo,c,x,y,z,o=1){
 let m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,transparent:o<1,opacity:o,depthWrite:o===1}))
 m.position.set(x,y,z);g.add(m);return m
}
function box(g,c,x,y,z,w,h,d){return mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z)}
function clear(g){for(let m of g.children){if(!m.isSprite)m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}g.clear()}
const v=(...a)=>new T.Vector3(...a)
function bone(a,b,c,w){
 let d=b.clone().sub(a),m=mesh(moving,new T.CapsuleGeometry(w,d.length(),5,10),c,...a.clone().lerp(b,.5).toArray(),.46)
 m.quaternion.setFromUnitVectors(v(0,1,0),d.normalize())
}
function hand(x,y,sign,c,targets,scale=1){
 const p=v(x,y,2.1),palm=mesh(moving,new T.SphereGeometry(1,24,16),c,x,y,2.1,.44)
 palm.scale.set(2*scale,1.8,0.62)
 bone(p,p.clone().add(v(0,-sign*3,1)),c,1.12*scale)
 for(let i=0;i<5;i++){
 const dx=(i-2)*scale*.83*(piano&&c===L?-1:1),root=p.clone().add(v(dx,sign*(i===0?.1:1),0))
 const end=targets[i]||root.clone().add(v(dx*.24,sign*[1.6,2.7,3,2.8,2.2][i],.35))
 const j=root.clone().lerp(end,.43),k=root.clone().lerp(end,.77)
 j.z+=.95;k.z+=.7
 bone(root,j,c,.34*scale);bone(j,k,c,.29*scale);bone(k,end,c,.25*scale)
 }
}
let piano=false,keys={},strings=6,focus=0,view=0
const fret=f=>-21+55*(1-2**(-f/12)),fx=f=>f?(fret(f)+fret(f-1))/2:-21.6,sy=s=>(s-(strings+1)/2)*.62
function build(){
 clear(base);keys={}
 if(piano){
 keyboard();planMotion()
 }else{
 box(base,0x36251d,0,0,-.5,42,strings*.62+.16,.8)
 mesh(base,new T.SphereGeometry(1,48,24),0x221a1a,26,0,-1).scale.set(9,8,.85)
 box(base,0x252c38,25,0,-.1,2,strings*.62+.5,.35)
 for(let i=0;i<=24;i++){
 if(i)fretLabel(i)
 box(base,0xb7bfc9,fret(i),0,0,i?.09:.3,strings*.62,.15)
 if([3,5,7,9,12,15,17,19,21,24].includes(i))for(let y of i%12?[0]:[-1,1])mesh(base,new T.SphereGeometry(.21),0xeee2c5,fx(i),y,0)
 }
 for(let s=1;s<=strings;s++)wires[s]=[0,1].map(()=>box(base,0xd0c3a9,3,sy(s),.21,1,.036+s*.012,.05))
 }
}
function camera(){
 if(!piano)focus=neckCenter
 cam.up.set(0,1,0)
 if(!piano&&view===3){
  cam.fov=42;cam.updateProjectionMatrix()
  orbit.target.set(focus,-.8,0)
  cam.position.set(4,-11,11).setLength(Math.max(16,1.5*neckSpan/cam.aspect)).add(orbit.target)
  cam.lookAt(orbit.target);return
 }
 cam.fov=piano?6:34
 cam.updateProjectionMatrix()
 let x=view===1?focus:view===2?(piano?rightX:24):piano?0:4
 if(piano){
 const range=keyRanges[view]??keyRanges[0]
 const center=range?.center??0
 const z=Math.max(17,Math.max(view?9:24,range?.width??0)*1.72/cam.aspect)
 // Longer focal length keeps black-key sidewalls out of the gaps.
 const distance=z*Math.tan(17*Math.PI/180)/Math.tan(cam.fov*Math.PI/360)
 orbit.target.set(center,-.85,0);cam.position.set(center,-.85,distance);orbit.update();return
 }
 if(!piano&&view===1){orbit.target.set(x,-1.35,0);cam.position.set(x,1,Math.max(17,1.75*neckSpan/cam.aspect));orbit.update();return}
 orbit.target.set(x,0,0);cam.position.set(x,-6,(view?Math.max(20,16/cam.aspect):Math.max(29,99/cam.aspect)));orbit.update()
}
new ResizeObserver(()=>{let w=scene.clientWidth,h=r.domElement.clientHeight;if(!w||!h)return;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();camera()}).observe(scene)
;['both','left','right'].forEach((id,i)=>$(id).onclick=()=>{view=i;camera()})
let rightX=5
function pose(ns){
 if(moving.children.length)clear(moving)
 if(piano&&readyHands)return
 if(piano){
 for(let m of Object.values(keys)){m.material.color.copy(m.userData.rest)}
 for(let h of [0,1]){
 let group=ns.filter(n=>n.h===h&&keys[n.m]).sort((a,b)=>a.m-b.m),targets=[]
 let x=group.length?group.reduce((a,n)=>a+keys[n.m].position.x-(h?1:-1)*((n.finger||3)-3)*.91,0)/group.length:h?rightX:focus
 
 if(h)rightX=x;else focus=x
 group.forEach((n,i)=>{
 let key=keys[n.m],b=key.userData.black
 key.material.color.setHex(h?R:L)
 targets[n.finger-1]=v(key.position.x,b?.6:-1.65,b?1:.5)
 })
 if(!readyHands)glassHand(x,h,targets)
 }
 }else{
 leftFrame()
 }

}




// Rotate about camera-local axes; a spherical polar clamp would stop at the poles.
ui.playerView.onclick=()=>{view=3;camera()}
ui.resetView.onclick=()=>{view=1;camera()}
ui.runLoop.onclick=()=>{
 if(!red)return
 ui.speed.value='0.5';changeRate(0);A=11.46;B=15.48
 ui.a.textContent='A 11.46';ui.b.textContent='B 15.48';jump(A)
 if(!playing)play.click()
}
// Camera framing is fixed: only the view buttons change it. Pointer, wheel and pinch input on the canvas are ignored.
window.__fretStage=()=>[...cam.position.toArray(),...orbit.target.toArray(),...cam.quaternion.toArray()].map(x=>x.toFixed(5)).join(',')
