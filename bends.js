// Performance suggestions inferred from the guitar stem. Values in semitones.
const bends=new Map([
 [2.846,[[0,0],[.24,1.2],[.42,2],[.65,1.8],[.85,2],[1,1.7]]],
 [8.329,[[0,0],[.28,0],[.4,1.9],[.52,2],[.63,1.77],[.72,2],[.84,1.75],[1,2]]],
 [10.537,[[0,0],[.15,.48],[.3,.95],[.39,.66],[.5,1],[.72,.74],[1,0]]],
 [19.679,[[0,0],[.16,1.5],[.26,2],[.47,2],[.59,1.65],[.76,2],[.9,1.8],[1,2]]]
])
function pitchAt(n,sec){
 if(!n?.bend?.length)return 0
 const u=T.MathUtils.clamp((sec-n.t)/(n.e-n.t),0,1),a=n.bend
 let j=a.findIndex(p=>p[0]>u)
 if(j<0)return a.at(-1)[1]
 if(!j)return a[0][1]
 const [x,y]=a[j-1],[b,c]=a[j]
 return y+(c-y)*(u-x)/(b-x)
}
function stretch(n){return n?pitchAt(n,t)*.35*(n.s<4?1:-1):0}
function drawCurve(g,n,x,y){
 const max=Math.max(...n.bend.map(p=>p[1]))
 if(max<=0)return
 g.save();g.strokeStyle='#ffcf75';g.lineWidth=2;g.lineJoin='round'
 const px=u=>x(n.t+(n.e-n.t)*u),py=d=>y-6-25*d/max
 g.beginPath()
 for(const [u,d] of n.bend)g.lineTo(px(u),py(d))
 g.stroke()
 const u=n.bend.find(p=>p[1]===max)[0],a=px(u),b=py(max)
 g.beginPath();g.moveTo(a-6,b+4);g.lineTo(a,b);g.lineTo(a-1,b+7);g.stroke()
 g.font='bold 12px "Microsoft YaHei",sans-serif';g.fillStyle='#ffda8b';g.fillText(max===2?'Full':max===1?'½':max/2,a,b-4)
 if(t>=n.t&&t<n.e){g.beginPath();g.arc(x(t),py(pitchAt(n,t)),4,0,Math.PI*2);g.fill()}
 g.restore()
}
const wires=[]
function drawStrings(f){
 for(let s=1;s<=strings;s++){
  const n=f.ns.find(n=>n.s===s&&n.e>t)
  const joint=v(n?fx(n.f):0,sy(s)+stretch(n),.21)
  const points=[v(-22,sy(s),.21),joint,v(28,sy(s),.21)]
  for(let k=0;k<2;k++){
   let wire=wires[s][k],dir=points[k+1].clone().sub(points[k])
   wire.position.lerpVectors(points[k],points[k+1],.5);wire.scale.x=dir.length()
   wire.rotation.z=Math.atan2(dir.y,dir.x)
   wire.material.color.setHex(n?0xffd17f:0xd0c3a9)
  }
 }
}
