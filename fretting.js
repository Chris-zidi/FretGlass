// Fret coordinates are fixed for the score. Each position has its own
// per-string window, independent of the chord being played over it.
let neckStart=0,neckColumns=13
const standardTuning=[64,59,55,50,45,40]
function tuningForBoard(){
 const tune=parts[+track.value]?.tuning
 return tune?.length?tune:standardTuning
}
function position(name,rows){
 return {name,rows,lo:Math.min(...rows.map(r=>r[0])),hi:Math.max(...rows.map(r=>r[1]))}
}
// Start at the E-shape major pentatonic, then walk one scale tone per
// string to build the overlapping D, C, A and G shapes in each octave.
function majorBoxes(root){
 const pent=[0,2,4,7,9],boxes=[]
 for(let base=root-16;base<25;base+=12){
  const frets=[0,0,-1,-1,-1,0].map(d=>base+d)
  for(const name of 'EDCAG'){
   const rows=frets.map((f,s)=>{
    let next=f+1
    while(!pent.includes((standardTuning[s]+next-root+24)%12))next++
    frets[s]=next
    return [Math.max(0,f),Math.min(24,next)]
   })
   if(rows.every(([lo,hi])=>hi>lo))boxes.push(position(name+' 型',rows))
  }
 }
 return boxes
}
function planLeft(){
 // Red Swan's existing analysis uses A-flat major. For unlabelled imports
 // use positions derived from the frets, without claiming a key or CAGED shape.
 const boxes=red?majorBoxes(8):Array.from({length:22},(_,lo)=>position(lo?'第 '+lo+' 把位':'开放把位',Array.from({length:strings},()=>[lo,lo+3])))
 // Minimise total travel for the phrase instead of re-centring on every attack.
 let cost=boxes.map(()=>0)
 const parents=frames.map((f,i)=>{
  const back=[]
  const change=i&&f.at-frames[i-1].at<.19?5:2.4
  cost=boxes.map(({lo,rows},j)=>{
   let best=Infinity
   for(let k=0;k<boxes.length;k++){
    const candidate=cost[k]+(j===k?0:change+.16*Math.abs(boxes[k].lo-lo))
    if(candidate<best){best=candidate;back[j]=k}
   }
   for(const n of f.ns){
    if(n.dead||!n.f&&!red)continue
    const [a,b]=rows[n.s-1]
    const distance=Math.max(a-n.f,0,n.f-b)
    best+=distance*distance*2+.08*Math.abs(n.f-(a+b)/2)
   }
   return best
  })
  return back
 })
 let choice=cost.indexOf(Math.min(...cost))
 for(let i=frames.length-1;i>=0;i--){
  frames[i].box=boxes[choice]
  choice=parents[i][choice]
 }
 // Don't expand a whole phrase around one wide slide or a long rest.
 const wide=f=>f.hit.some(n=>n.slide?.some(([,d])=>Math.abs(d)>3))
 let low=24,high=0
 for(let i=0;i<frames.length;){
  const base=frames[i].box,rows=base.rows.map(r=>r.slice())
  let j=i
  while(j<frames.length&&frames[j].box===base){
   if(j>i&&(wide(frames[j])||wide(frames[j-1])||frames[j].at-frames[j-1].hit[0].e>.14))break
   // Include non-scale passing tones and sustained strings in the contour.
   for(const {s,f,slide,dead} of frames[j].ns){
    if(dead)continue
    const row=rows[s-1]
    const path=(slide||[]).map(([,d])=>Math.round(f+d))
    row[0]=Math.min(row[0],f,...path);row[1]=Math.max(row[1],f,...path)
   }
   j++
  }
  const window=position(wide(frames[i])?'滑弦区':base.name,rows)
  window.first=i;window.after=j
  low=Math.min(low,window.lo);high=Math.max(high,window.hi)
  for(;i<j;i++){frames[i].box=window;frames[i].home=base.lo}
 }
 neckColumns=Math.min(25,Math.max(13,high-low+3))
 neckStart=Math.max(0,Math.min(25-neckColumns,Math.floor((low+high-neckColumns+1)/2)))
}
