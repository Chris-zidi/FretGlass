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
// Keep the gauge and the string on the same audio clock, including seeks.
// The scale is in whole tones. Slide distance is a fret change, never a bend.
function showBendGauge(n){
 const d=n?Math.max(0,Math.min(3,motionAt(n,n.bend,t))):0
 const value=d.toFixed(2)
 if(ui.bendTrack.getAttribute('aria-valuenow')!==value){
  ui.bendTrack.setAttribute('aria-valuenow',value)
  ui.bendTrack.style.setProperty('--rise',d/3)
 }
 let label='推弦幅度'
 if(n){
  const u=(t-n.t)/(n.e-n.t)
  const peak=Math.max(...n.bend.map(p=>p[1]))
  const change=curveValue(n.bend,u+.035)-curveValue(n.bend,u-.035)
  const vibrato=n.kind?.includes('揉')
  const returning=n.bend.at(-1)[1]<.5&&u>.5&&change<-.12
  if(vibrato&&peak<.81)label='揉弦'
  else if(vibrato&&u>.32&&u<.86)label='推弦加揉'
  else if(returning||change<-.12)label='回落'
  else if(d<.1&&change<.05)label='原音'
  else if(change>.08)label='推高'
  else label='稳住'
 }
 if(ui.bendAction.textContent!==label)ui.bendAction.textContent=label
 ui.bendGauge.classList.toggle('live',!!n)
}
function tabFret(n,u=0){
 return n.dead?'X':Math.round(n.f+curveValue(n.slide,u))
}
function bendMark(n,peak){
 if(n.harmonic||n.kind?.includes('揉弦')&&!n.kind.includes('推'))return '揉'
 if(n.kind?.includes('全音'))return 'Full'
 if(n.kind?.includes('半音'))return '½'
 if(n.kind?.includes('小三度'))return '1½'
 return peak>=2.8?'1½':peak>=1.8?'Full':peak>=1.3?'¾':peak>=.8?'½':peak>=.35?'¼':'微推'
}
// The solo has one lead line. Reserve the space above string 1 for its
// gesture, so even a wide release on string 3 cannot cross another fret.
function drawSoloMotion(g,n,x){
 const px=u=>x(n.t+(n.e-n.t)*u)
 const now=(t-n.t)/(n.e-n.t)
 const label=(text,u)=>{
  const half=g.measureText(text).width/2
  const cx=Math.min(px(1)-half,Math.max(px(0)+half,px(u)))
  g.fillText(text,cx,36,Math.max(13,px(1)-px(0)-2))
 }
 function trace(points,py,color,first=0,last=points.length-1){
  g.strokeStyle=g.fillStyle=color
  g.beginPath()
  for(let i=first;i<=last;i++)g.lineTo(px(points[i][0]),py(points[i][1]))
  g.stroke()
  if(now>=points[first][0]&&now<points[last][0]){
   g.beginPath();g.arc(x(t),py(curveValue(points,now)),3.6,0,Math.PI*2)
   g.strokeStyle='#0a171b';g.stroke();g.fill()
   g.strokeStyle=color
  }
 }
 if(n.bend?.length){
  const rise=n.bend.map(p=>p[1]),peak=Math.max(...rise),mark=bendMark(n,peak)
  const lo=Math.min(0,...rise),scale=20/Math.max(peak-lo,mark==='揉' ? .55 : 2)
  const py=d=>63-(d-lo)*scale
  const u=n.bend[rise.indexOf(peak)][0]
  trace(n.bend,py,gold)
  label(mark,u)
  if(mark!=='揉'){
   // A pre-bend starts high. Its first movement is a release, never a new push.
   const release=peak-rise.at(-1)>.6&&rise.at(-1)<.5
   const i=release?rise.findIndex((d,j)=>j>0&&n.bend[j][0]>u&&d<=peak-.6):rise.indexOf(peak)
   if(i>0){
    const a=px(n.bend[i][0]),b=py(rise[i]),dir=release?-1:1
    g.beginPath();g.moveTo(a-5,b+dir*3);g.lineTo(a,b);g.lineTo(a,b+dir*6);g.stroke()
   }
  }
 }
 if(n.slide?.length){
  const path=n.slide,start=path[0][1],end=path.at(-1)[1]
  if(start===end)return
  const first=path.findIndex(p=>p[1]!==start)-1,last=path.findLastIndex(p=>p[1]!==end)+1
  const py=d=>63-17*(d-Math.min(start,end))/Math.abs(end-start)
  trace(path,py,shade,first,last)
  label(String(tabFret(n,1)),path[last][0])
 }
}
function drawCurve(g,n,x,y){
 const px=u=>x(n.t+(n.e-n.t)*u)
 g.save()
 g.lineWidth=2;g.lineJoin='round';g.font='bold 12px "Microsoft YaHei",sans-serif'
 if(hotel&&videoSolo){
  drawSoloMotion(g,n,x)
  g.restore()
  return
 }
 if(n.bend?.length){
  const peak=Math.max(...n.bend.map(p=>p[1])),py=d=>y-9-22*d/Math.max(1,peak)
  g.strokeStyle=gold;g.fillStyle=gold
  g.beginPath()
  for(const [u,d] of n.bend)g.lineTo(px(u),py(d))
  g.stroke()
  const up=n.bend.find(p=>p[1]>=Math.min(peak,2))
  const a=px(up[0]),b=py(up[1])
  const vibrato=n.harmonic||n.kind?.includes('揉弦')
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
