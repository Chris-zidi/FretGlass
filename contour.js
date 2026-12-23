// One time axis per measure: changing playback speed must not change the contour.
const moodColors={铺垫:'#88baff',高潮:'#ffad63',回落:'#c1a1ff',舒展:'#94a9bf',回家:'#67efd1'}
let contour=[],moodStart=0,moodCount=1,moodLast=-1
function buildContour(){
 const measures=barOrder.map((b,i)=>{
  b.until=barOrder[i+1]?.at??end
  const hits=b.frames.flatMap(f=>f.hit)
  const peak=hits.reduce((m,n)=>Math.max(m,n.m),0)
  const volume=hits.reduce((s,n)=>s+(n.vel??60),0)/Math.max(1,hits.length)
  return [volume,peak,Math.sqrt(hits.length/Math.max(.5,b.until-b.at)),b.cue.tone==='pull'?1:b.cue.tone==='home'?0:.45]
 })
 const features=[.42,.2,.26,.12].map((weight,k)=>{
  const sorted=measures.map(v=>v[k]).sort((a,b)=>a-b)
  const lo=sorted[Math.floor(sorted.length*.05)],hi=sorted[Math.floor(sorted.length*.95)]
  return measures.map(v=>weight*(hi>lo?Math.min(1,Math.max(0,(v[k]-lo)/(hi-lo))):.5))
 })
 const raw=measures.map((_,i)=>features.reduce((s,f)=>s+f[i],0))
 const at=(list,i)=>list[Math.max(0,Math.min(i,list.length-1))]
 const levels=raw.map((x,i)=>.54*x+.23*(at(raw,i-1)+at(raw,i+1)))
 const peak=levels.reduce((j,x,i)=>x>levels[j]?i:j,0)
 const range=levels[peak]-Math.min(...levels)
 contour=barOrder.map((b,i)=>{
  const value=levels[i]
  const rise=at(levels,i+2)-at(levels,i-1)
  const crest=range>.08&&value>=levels[peak]-.14*range
  const phase=crest?'高潮':rise>.065?'铺垫':rise<-.065?'回落':'舒展'
  return {value,phase,home:b.cue.role==='回家',peak:crest&&i===peak}
 })
 moodLast=-1
 ui.moodGraph.innerHTML=drawMood(0,contour.length,true)
 const tickCount=Math.min(6,contour.length)
 ui.moodTicks.replaceChildren()
 for(let j=0;j<tickCount;j++){
  const tick=document.createElement('span')
  tick.textContent=barOrder[Math.round(j*(contour.length-1)/Math.max(1,tickCount-1))].bar
  ui.moodTicks.append(tick)
 }
 ui.moodPeak.hidden=!contour[peak].peak
 ui.moodPeak.textContent='高潮 · 第 '+barOrder[peak].bar+' 小节'
 ui.moodPeak.onclick=()=>jump(barOrder[peak].at)
 ui.moodSeek.max=contour.length
}
function drawMood(start,count,whole){
 const id=whole?'songFill':'partFill'
 const x=i=>(i-start+.5)*1000/count
 const y=i=>89-78*contour[Math.min(contour.length-1,Math.max(0,i))].value
 const boundary=i=>(y(i-1)+y(i))/2
 let path='M0 '+boundary(start),marks='',bands=''
 for(let i=start;i<start+count;i++){
  const c=contour[i],mid=x(i),w=1000/count
  path+=' Q'+mid+' '+y(i)+' '+(mid+w/2)+' '+boundary(i+1)
  const col=moodColors[c.phase]
  bands+='<rect x="'+(mid-w/2)+'" width="'+w+'" height="100" fill="'+col+'" opacity=".09"/>'
  if(whole){
   if(c.phase==='铺垫'||c.phase==='回落')marks+='<rect x="'+(mid-w/2)+'" y="0" width="'+w+'" height="4" fill="'+col+'" opacity=".75"/>' 
   if(c.home)marks+='<path d="M'+mid+' 86v12" stroke="#67efd1" stroke-width="3" vector-effect="non-scaling-stroke"/>'
   if(c.phase==='高潮')marks+='<rect x="'+(mid-w/2)+'" width="'+w+'" height="6" fill="#ffad63"/>'
  }else marks+='<path d="M'+(mid-w/2)+' 0v100" stroke="#586474" vector-effect="non-scaling-stroke"/>'
 }
 return '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="90"><stop stop-color="#ffad63"/><stop offset=".49" stop-color="#99bfff"/><stop offset="1" stop-color="#8c92c4"/></linearGradient></defs>'+bands+'<path d="'+path+' L1000 100H0Z" fill="url(#'+id+')" opacity=".24"/><path d="'+path+'" fill="none" stroke="url(#'+id+')" stroke-width="2.3" vector-effect="non-scaling-stroke"/>'+marks+'</svg>'
}
function pageContour(page,barWidth,W){
 moodStart=page[0].order;moodCount=page.length
 const left=85/W*100+'%',width=barWidth*page.length/W*100+'%'
 Object.assign(ui.moodLocal.style,{left,width})
 Object.assign(ui.moodWindow.style,{left:100*moodStart/contour.length+'%',width:100*moodCount/contour.length+'%'})
 ui.moodLocal.innerHTML=drawMood(moodStart,moodCount,false)
 for(const b of page){
  const c=contour[b.order],tag=document.createElement('span')
  tag.style.left=(b.order-moodStart)*100/moodCount+'%'
  tag.style.color=moodColors[c.home?'回家':c.phase]
  tag.textContent=c.phase+(c.home?' · 回家':'')
  ui.moodLocal.append(tag)
 }
 ui.moodLocal.append(ui.partCursor)
}
function syncContour(b){
 const i=b.order,position=i+Math.max(0,Math.min(.99999,(t-b.at)/Math.max(.001,b.until-b.at)))
 ui.songCursor.style.left=100*position/contour.length+'%'
 ui.partCursor.style.left=100*(position-moodStart)/moodCount+'%'
 if(moodLast===i)return
 moodLast=i
 const c=contour[i]
 ui.moodNow.textContent='第 '+b.bar+' / '+barOrder.length+' 小节　'+c.phase+(c.home?' · 回家':'')
 ui.moodSeek.value=i+1
 ui.moodSeek.setAttribute('aria-valuetext',ui.moodNow.textContent)
}
ui.moodSeek.oninput=()=>jump(barOrder[+ui.moodSeek.value-1].at)
ui.moodPlot.onclick=e=>{
 const r=ui.moodPlot.getBoundingClientRect()
 const i=Math.max(0,Math.min(barOrder.length-1,Math.floor((e.clientX-r.left)/r.width*barOrder.length)))
 jump(barOrder[i].at)
}
