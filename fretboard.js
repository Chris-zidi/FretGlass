function boardElement(parent,tag,attrs,label){
 const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
 if(label!=null)el.textContent=label
 parent.append(el)
 return el
}
// Rounded outline follows each string's actual range. Avoid rounding
// across the next corner when two edges almost coincide during a shift.
function windowPath(edges,y,dy){
 const points=[]
 for(const side of [1,0])for(let j=0;j<edges.length;j++){
  const i=side?j:edges.length-1-j,x=edges[i][side],d=side?dy/2:-dy/2
  points.push([x,y(i)-d],[x,y(i)+d])
 }
 function toward([a,b],[c,d]){
  const q=Math.min(.5,7/(Math.abs(a-c)+Math.abs(b-d)||1))
  return (a+q*(c-a))+' '+(b+q*(d-b))
 }
 return points.map((p,i)=>(i?'L':'M')+toward(p,points.at(i-1))+'Q'+p.join(' ')+' '+toward(p,points[(i+1)%points.length])).join('')+'Z'
}
function mountBoard(width){
 const W=Math.max(420,width),left=36,dx=(W-left-8)/neckColumns
 const dy=Math.round(Math.min(39,Math.max(29,W*.028),Math.max(29,innerHeight*.04)))
 const top=40,H=top+strings*dy+7
 const x=f=>left+(f-neckStart+.5)*dx,y=s=>top+(s+.5)*dy
 const tune=tuningForBoard(),cells=[],numbers=[],lanes=[]
 ui.neck.replaceChildren()
 const svg=boardElement(ui.neck,'svg',{viewBox:'0 0 '+W+' '+H,'text-anchor':'middle','font-size':14,role:'img','aria-label':'琴头在左，第一弦在最上方'})
 const add=(tag,attrs,text)=>boardElement(svg,tag,attrs,text)
 const defs=add('defs',{})
 defs.innerHTML='<linearGradient id="glass" x2="0" y2="1"><stop stop-color="#183737"/><stop offset="1" stop-color="#0a1d20"/></linearGradient><radialGradient id="lightPool"><stop stop-color="#ffbb50" stop-opacity=".95"/><stop offset="1" stop-color="#ffb93e" stop-opacity="0"/></radialGradient>'
 add('rect',{x:0,y:top-5,width:W,height:H-top+5,rx:7,fill:'url(#glass)'})
 const contour=add('path',{fill:'#48e7c2','fill-opacity':.115,stroke:shade,'stroke-width':2,'stroke-linejoin':'round'})
 for(let k=0;k<neckColumns;k++){
  const f=k+neckStart,cx=x(f)
  numbers.push(add('text',{x:cx,y:24,fill:'#95b1b3','font-size':Math.min(16,dx*.62)},f))
  add('path',{d:'M'+(cx-dx/2)+' '+top+'v'+(dy*strings),stroke:f===1?'#91aaa4':'#416162','stroke-width':f===1?3:1})
  if([3,5,7,9,12,15,17,19,21,24].includes(f)){
   for(const row of (f%12?[.5]:[1/3,2/3]))add('circle',{cx,cy:top+strings*dy*row,r:3.3,fill:'#89a8a6',opacity:.52})
  }
 }
 for(let i=0;i<strings;i++){
  add('path',{d:'M'+left+' '+y(i)+'H'+(W-5),stroke:'#82a6a5','stroke-opacity':.65,'stroke-width':.8+i*.15})
  for(let k=0;k<neckColumns;k++){
   const f=neckStart+k,pc=(tune[i]+f)%12
   const dot=add('g',{transform:'translate('+x(f)+' '+y(i)+')'})
   const disk=boardElement(dot,'circle',{})
   const text=boardElement(dot,'text',{y:4,'font-size':Math.min(13,dx*.55),'data-pc':pc},boardDegree(pc))
   cells.push({i,f,pc,dot,disk,text,scale:boardScale.includes(boardStep(pc))})
  }
 }
 const preview=add('g',{'data-preview':'next',stroke:'#ffdb90',fill:'none'})
 const target=boardElement(preview,'circle',{'stroke-dasharray':'3 3','stroke-width':1.8})
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 for(let i=0;i<strings;i++){
  const line=add('path',{stroke:gold,'stroke-width':1.6,fill:'none',opacity:.8})
  const tag=add('circle',{cx:17,cy:y(i),r:12,fill:gold})
  const letter=add('text',{x:17,y:y(i)+4,'font-size':11},String(i+1)+'弦')
  const spot=add('g',{})
  const glow=boardElement(spot,'circle',{r:34,fill:'url(#lightPool)'})
  const disk=boardElement(spot,'circle',{'data-string':i+1,r:Math.min(14,dx*.51,dy*.45),fill:gold,stroke:'#ffeec6','stroke-width':1.4})
  const text=boardElement(spot,'text',{y:5,fill:'#231709','font-size':Math.min(15,dx*.63)})
  lanes.push({line,letter,tag,spot,glow,disk,text})
 }
 let previous
 const obscured=[]
 function updateWindow(box,next,u,c){
  const key=[box.first,c.root,c.tones.join('.'),u].join(':')
  if(key===previous)return
  previous=key
  const edges=box.rows.map(([a,b],i)=>{
   const [l,h]=next.rows[i]
   return [x(a+(l-a)*u)-dx*.48,x(b+(h-b)*u)+dx*.48]
  })
  contour.setAttribute('d',windowPath(edges,y,dy))
  contour.setAttribute('data-zone',box.lo)
  numbers.forEach((el,k)=>el.setAttribute('fill',edges.some(([a,b])=>x(k+neckStart)>=a&&x(k+neckStart)<=b)?shade:'#8ba6aa'))
  for(const {i,f,pc,dot,disk,text,scale} of cells){
   const [a,b]=edges[i],inside=Math.max(0,Math.min(1,Math.min(x(f)-a,b-x(f))/dx+.5))
   const chord=c.tones.includes(pc),root=pc===c.root
   dot.style.display=chord||scale&&inside?'':'none'
   if(!chord&&!scale)continue
   disk.setAttribute('r',Math.min(dx*.45,dy*.39,4+inside*(chord?9:7)))
   disk.setAttribute('fill',root&&inside>.45?shade:'#102628')
   disk.setAttribute('stroke',chord?shade:'none')
   disk.setAttribute('opacity',.36+.64*inside)
   text.setAttribute('opacity',inside)
   text.setAttribute('fill',root?'#0d2724':chord?'#baffee':'#9abebd')
  }
 }
 return function paint(f,c,notes){
  const box=f.box,after=frames[box.after]
  // Interpolate from the audio clock so scrubbing, A/B and slow playback
  // all show the same pose at the same timestamp, even after a seek.
  const leadIn=after?Math.min(.22,(after.at-frames[box.first].at)*.45):0
  const u=leadIn?Math.max(0,Math.min(1,1-(after.at-t)/leadIn)):0
  updateWindow(box,after?.box||box,u*u*(3-2*u),c)
  // A dashed guide predicts a single landing. No slide or additional
  // attack is implied, and polyphonic destinations are left to TAB.
  const next=frames[index+1],ahead=next?.at-t
  const landing=hotel&&hotelVoice>=0?next?.hit.filter(hotelAudible):next?.hit
  const hint=landing?.length===1&&ahead>0&&ahead<.36&&(!B||next.at<B)?landing[0]:null
  if(hint&&!hint.dead&&!notes.some(n=>n.s===hint.s&&n.f===hint.f)){
   const phase=Math.min(1,(.36-ahead)/Math.min(.16,next.at-f.at))
   preview.style.display=''
   preview.setAttribute('transform','translate('+x(hint.f)+' '+y(hint.s-1)+')')
   preview.setAttribute('opacity',.4+.56*phase)
   target.setAttribute('r',Math.min(dx*.46,dy*.47,15)+(reduced.matches?0:3*(1-phase)))
  }else preview.style.display='none'
  for(const dot of obscured)dot.removeAttribute("opacity")
  obscured.length=0
  lanes.forEach(({line,letter,tag,spot,glow,disk,text},i)=>{
   const n=notes.find(n=>!n.dead&&n.s===i+1)
   if(spot.style.display!==(n?'':'none')||!spot.hasAttribute('transform')){
    line.style.display=tag.style.display=spot.style.display=n?'':'none'
    letter.setAttribute('fill',n?'#162321':'#c5dad8')
    if(!n){disk.removeAttribute('data-fret');spot.removeAttribute('data-harmonic');disk.setAttribute('stroke','#ffeec6');disk.setAttribute('stroke-width',1.4);spot.setAttribute('transform','translate(0 0)');return}
   }
   if(!n)return
   const bend=motionAt(n,n.bend,t),slide=motionAt(n,n.slide,t)
   const px=x(n.f+slide),py=y(i)+Math.max(-.35,Math.min(.77,bend*.27))*dy*(i<strings/2?1:-1)
   if(bend||slide){
    for(const row of [i,i+(i<strings/2?1:-1)]){
     const cell=cells[row*neckColumns+Math.round(n.f+slide)-neckStart]
     if(cell&&Math.abs(y(row)-py)<dy*.92){
      cell.dot.setAttribute('opacity',0)
      obscured.push(cell.dot)
     }
    }
   }
   line.setAttribute('d','M'+left+' '+y(i)+'L'+px+' '+py+'L'+(W-4)+' '+y(i))
   spot.setAttribute('transform','translate('+px+' '+py+')')
   glow.setAttribute('r',30+15*Math.max(0,1-(t-n.t)/.15))
   disk.setAttribute('data-fret',Math.round(n.f+slide))
   const name=boardDegree(playedPitch(n))
   if(Boolean(n.harmonic)!==spot.hasAttribute('data-harmonic')){
    spot.toggleAttribute('data-harmonic',!!n.harmonic)
    disk.setAttribute('stroke',n.harmonic?'#60e5cf':'#ffeec6')
    disk.setAttribute('stroke-width',n.harmonic?3:1.4)
   }
   if(text.textContent!==name)text.textContent=name
  })
 }
}
let paintBoard
new ResizeObserver(()=>{
 if(piano||index<0||!ui.neck.clientWidth)return
 paintBoard=mountBoard(ui.neck.clientWidth)
 study()
}).observe(ui.neck)
