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
// Every layout: hand listening tabs (听双手/只听左手/只听右手) sit right beside the progress bar.
group.after(ui.listenHands)
if(coarseTouch){
 // Tablets/phones: small ±3 s step buttons flanking the progress bar, and the practice controls on their own row.
 for(const [id,label,text,side] of [['seekBack','后退 3 秒','−3s','before'],['seekFwd','前进 3 秒','+3s','after']]){
  const btn=document.createElement('button')
  btn.type='button';btn.id=id;btn.textContent=text;btn.title=label;btn.setAttribute('aria-label',label)
  ui.seek[side](btn)
 }
 // Force the practice row (tempo + seek buttons) onto its own line on touch devices only.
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
function build(){
 clear(base);keys={}
 if(piano){loadPianoHands();keyboard();planMotion()}
}
function camera(){
 if(!piano)return
 cam.up.set(0,1,0)
 cam.fov=6
 const range=keyRanges[view]??keyRanges[0]
 // The two-hand overview is of the instrument, independent of the song's register.
 // For a hand close-up, centre its notes without panning beyond either end of the keys.
 const full=view===0||!range
 const span=Math.max(10.4*cam.aspect,full?whiteKeyCount+2:Math.max(9,range.width)*1.05)
 const pan=Math.max(0,(whiteKeyCount-span)/2)
 const center=full?pianoCenter:T.MathUtils.clamp(range.center,pianoCenter-pan,pianoCenter+pan)
 // The long lens needs extra depth to fit all 88 keys on a narrow screen.
 const distance=span/(2*cam.aspect*Math.tan(cam.fov*Math.PI/360))
 cam.far=Math.max(400,distance+20);cam.updateProjectionMatrix()
 orbit.target.set(center,-.85,0);cam.position.set(center,-.85,distance);orbit.update();return
 }
new ResizeObserver(()=>{let w=scene.clientWidth,h=r.domElement.clientHeight;if(!w||!h)return;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();camera()}).observe(scene)
;['both','left','right'].forEach((id,i)=>$(id).onclick=()=>{view=i;camera()})
let rightX=5
function pose(ns){
 if(moving.children.length)clear(moving)
 if(piano&&readyHands)return
 if(piano){
 for(let m of Object.values(keys)){m.material.color.copy(m.userData.rest)}
 if(!learn.on&&!hideKeyColors&&(pitchMode?null:heardHand)===null)for(const m of chordToneKeysAt(t))if(keys[m])keys[m].material.color.lerp(chordGold,.62)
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
 }
}
function practiceRun(a,b,speed){
 if(!red||piano)return
 resetLoop()
 ui.speed.value=speed;changeRate(0)
 A=a;B=b
 ui.a.textContent='A '+A.toFixed(3);ui.b.textContent='B '+B.toFixed(3);jump(A)
 if(!playing)play.click()
}
ui.runLoop.onclick=()=>practiceRun(...lead.run,.5)
// Camera framing is fixed: only the view buttons change it. Pointer, wheel and pinch input on the canvas are ignored.
window.__fretStage=()=>[...cam.position.toArray(),...orbit.target.toArray(),...cam.quaternion.toArray()].map(x=>x.toFixed(5)).join(',')
