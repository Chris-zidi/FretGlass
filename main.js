import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {importer} from '@coderline/alphatab'
import {Midi} from '@tonejs/midi'
const $=id=>document.getElementById(id), ui=Object.fromEntries([...document.querySelectorAll('[id]')].map(e=>[e.id,e]))
const {scene,mode,track,strip,seek,play}=ui
const world=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.1,400),r=new T.WebGLRenderer({antialias:true,alpha:true})
scene.append(r.domElement)
r.setPixelRatio(Math.min(devicePixelRatio,2))
const orbit=new OrbitControls(cam,r.domElement)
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
const fret=f=>-21+55*(1-2**(-f/12)),fx=f=>f?(fret(f)+fret(f-1))/2:-21.6,sy=s=>(strings+1)/2-s
function build(){
 clear(base);keys={}
 if(piano){
 box(base,0x231f22,0,4.7,0,53,1.1,.6)
 box(base,0x991c29,0,4.12,.27,53,.18,.09)
 let x=-26
 for(let n=21;n<=108;n++){
 const black=[1,3,6,8,10].includes(n%12)
 keys[n]=box(base,black?0x101524:0xdbe2eb,black?x-.5:x,black?1.65:0,black?.53:0,black?.6:.95,black?4.7:8,.55)
 keys[n].userData={c:keys[n].material.color.getHex(),black}
 if(!black)x++
 }
 }else{
 box(base,0x36251d,0,0,-.5,42,strings+.35,.8)
 mesh(base,new T.SphereGeometry(1,48,24),0x221a1a,26,0,-1).scale.set(9,8,.85)
 box(base,0x252c38,25,0,-.1,2,strings+.5,.35)
 for(let i=0;i<=24;i++){
 if(i)fretLabel(i)
 box(base,0xb7bfc9,fret(i),0,0,i?.09:.3,strings,.15)
 if([3,5,7,9,12,15,17,19,21,24].includes(i))for(let y of i%12?[0]:[-1,1])mesh(base,new T.SphereGeometry(.21),0xeee2c5,fx(i),y,0)
 }
 for(let s=1;s<=strings;s++)wires[s]=[0,1].map(()=>box(base,0xd0c3a9,3,sy(s),.21,1,.036+s*.012,.05))
 }
}
function camera(){
 let x=view===1?focus:view===2?(piano?rightX:24):piano?0:4
 if(piano){
 const center=view===1?focus:view===2?rightX:(focus+rightX)/2
 const z=Math.max(17,((view?9:Math.abs(rightX-focus)+10)/cam.aspect)*1.72)
 orbit.target.set(center,-1,0);cam.position.set(center,-4,z);orbit.update();return
 }
 if(!piano&&view===1){orbit.target.set(x,-1.35,0);cam.position.set(x,4.2,Math.max(18,30/cam.aspect));orbit.update();return}
 orbit.target.set(x,0,0);cam.position.set(x,-6,(view?Math.max(20,16/cam.aspect):Math.max(29,99/cam.aspect)));orbit.update()
}
new ResizeObserver(()=>{let w=scene.clientWidth,h=r.domElement.clientHeight;if(!w||!h)return;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();camera()}).observe(scene)
;['both','left','right'].forEach((id,i)=>$(id).onclick=()=>{view=i;camera()})
let rightX=5
function pose(ns){
 clear(moving)
 if(piano){
 for(let m of Object.values(keys)){m.material.color.setHex(m.userData.c);m.position.y=m.userData.black?1.65:0}
 for(let h of [0,1]){
 let group=ns.filter(n=>n.h===h&&keys[n.m]).sort((a,b)=>a.m-b.m),targets=[]
 let x=group.length?group.reduce((a,n)=>a+keys[n.m].position.x-(h?1:-1)*((n.finger||3)-3)*.91,0)/group.length:h?rightX:focus
 
 if(h)rightX=x;else focus=x
 group.forEach((n,i)=>{
 let key=keys[n.m],b=key.userData.black
 key.material.color.setHex(h?R:L);key.position.y-=.2
 targets[n.finger-1]=v(key.position.x,b?.6:-1.65,b?1:.5)
 })
 if(!readyHands)glassHand(x,h,targets)
 }
 }else{
 leftFrame()
 }
 if(piano)camera()
}



