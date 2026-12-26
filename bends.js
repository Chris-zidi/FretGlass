// Legacy v2/v3 target-pitch mapping only. New rows store starting pitches.
const bends=new Map([
 [2.846,[[0,0],[.24,1.2],[.42,2],[.65,1.8],[.85,2],[1,1.7]]],
 [8.329,[[0,0],[.28,0],[.4,1.9],[.52,2],[.63,1.77],[.72,2],[.84,1.75],[1,2]]],
 [10.537,[[0,0],[.15,.48],[.3,.95],[.39,.66],[.5,1],[.72,.74],[1,0]]],
 [19.679,[[0,0],[.16,1.5],[.26,2],[.47,2],[.59,1.65],[.76,2],[.9,1.8],[1,2]]]
])
// Both movements change pitch. Only slides move along the fretboard.
function curveValue(points,u){
 if(!points?.length)return 0
 const j=points.findIndex(p=>p[0]>u)
 if(j<0)return points.at(-1)[1]
 if(!j)return points[0][1]
 const [a,from]=points[j-1],[b,to]=points[j]
 return from+(to-from)*(u-a)/(b-a)
}
function motionAt(n,points,sec){return curveValue(points,(sec-n.t)/(n.e-n.t))}
function pitchAt(n,sec){return motionAt(n,n.bend,sec)+motionAt(n,n.slide,sec)}
function motionKnots(n){
 return [...new Set([...(n.bend||[]),...(n.slide||[])].map(p=>p[0]))].sort((a,b)=>a-b)
}
function drawCurve(g,n,x,y){
 const px=u=>x(n.t+(n.e-n.t)*u)
 g.save()
 g.lineWidth=2;g.lineJoin='round';g.font='bold 12px "Microsoft YaHei",sans-serif'
 if(n.bend?.length){
  const peak=Math.max(...n.bend.map(p=>p[1])),py=d=>y-9-22*d/Math.max(1,peak)
  g.strokeStyle=gold;g.fillStyle=gold
  g.beginPath()
  for(const [u,d] of n.bend)g.lineTo(px(u),py(d))
  g.stroke()
  const up=n.bend.find(p=>p[1]>=Math.min(peak,2))
  const a=px(up[0]),b=py(up[1])
  const vibrato=n.harmonic||n.kind?.startsWith('揉弦')
  if(!vibrato){
   g.beginPath();g.moveTo(a-6,b+4);g.lineTo(a,b);g.lineTo(a,b+7);g.stroke()
  }
  g.fillText(vibrato?'揉':n.kind?.includes('全音')||peak===2?'Full':peak===1?'½':'推',a,b-5)
  if(t>=n.t&&t<n.e){g.beginPath();g.arc(x(t),py(motionAt(n,n.bend,t)),3,0,Math.PI*2);g.fill()}
 }
 if(n.slide?.length){
  const end=n.slide.at(-1)[1],up=end>0
  const first=n.slide.findIndex(p=>p[1]!==0)
  const last=n.slide.findIndex(p=>p[1]===end)
  if(first>0&&last>0){
   const a=px(n.slide[first-1][0]),b=px(n.slide[last][0])
   g.strokeStyle=shade;g.fillStyle=shade
   g.beginPath();g.moveTo(a,y+(up?6:-7));g.lineTo(b,y+(up?-7:6));g.stroke()
   const label=String(Math.round(n.f+end))
   g.fillText(label,b,y-11)
  }
 }
 g.restore()
}
