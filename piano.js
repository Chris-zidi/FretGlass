// One page contains complete onset groups; both notations use the same x coordinate.
const ink=['#ffae68','#c599ff']
let pageKey='',locations=[],scoreWidth=0,pageFrames=[],firstFrame=0,barOrder=[],scoreRight=0
const noteHeads=new Map()
let litNotes=''
let fxStamp='',fxInfo=null,hotBoxIdx=-1
function resetChordFx(){fxStamp=''}
function chordMomentInfo(f){
 const h=f.hit
 // Only real chords (3+ notes sounding together) get the highlight; melody+bass two-note beats stay quiet.
 if(h.length<3)return null
 const hs=[...new Set(h.map(n=>n.h))]
 const both=hs.length>1
 return {notes:h.length,hands:hs,both,handTxt:both?'双手同时':(hs[0]?'右手':'左手')}
}
function staffY(n){
 const step=(ensemble?[0,0,1,1,2,3,3,4,4,5,5,6]:[0,1,1,2,2,3,4,4,5,5,6,6])[n.m%12]
 return (n.h?190:277)-5*(7*(Math.floor(n.m/12)-1)+step-(n.h?30:18))
}
function pianoScore(){
 if(!piano||index<0)return
 const width=ui.paper.clientWidth
 const capacity=width<760?1:2
 const currentBar=frames[index].bar
 const start=Math.floor(barMap.get(currentBar).order/capacity)*capacity
 const key=[width,start,capacity].join('-')
 if(pageKey!==key){
  const page=barOrder.slice(start,start+capacity)
  const W=Math.max(capacity===1?490:840,width)
  const barWidth=(W-106)/capacity
  const rows=page.flatMap(b=>b.frames)
  scoreWidth=W;pageFrames=rows;firstFrame=page[0].first
  noteHeads.clear();pageKey=key;barStrip(page,barWidth,W)
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -46 '+W+' 406" preserveAspectRatio="none" fill="#f2f4ff">'
  const text=(x,y,s,fs=15,col='#ecedf7',font='Microsoft YaHei,sans-serif')=>{svg+='<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+fs+'" font-family="'+font+'" text-anchor="middle">'+s+'</text>'}
  const line=(x,y,b,e,c='#787f96',w=1)=>{svg+='<path d="M'+x+' '+y+'L'+b+' '+e+'" stroke="'+c+'" stroke-width="'+w+'"/>'}
  const headShift=46
  text(39,19-headShift,'1 = '+flat[tonic()],13);text(39,44-headShift,'右手音名',13,ink[1]);text(39,92-headShift,'左手音名',13,ink[0])
  text(39,111,'右手首调',13,ink[1]);text(39,353,'左手首调',13,ink[0])
  line(8,112-headShift,W-8,112-headShift,'#363d54')
  svg+='<defs><radialGradient id="chordGlowGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff0bd" stop-opacity=".85"/><stop offset="52%" stop-color="#ffcf79" stop-opacity=".3"/><stop offset="100%" stop-color="#ffcf79" stop-opacity="0"/></radialGradient></defs>'
  svg+='<g transform="translate(0 40)">'
  for(let h of [0,1]){
   const top=h?150:237
   for(let k=0;k<5;k++)line(25,top+k*10,85+page.length*barWidth,top+k*10,'#858ba0')
   if(tonic()===10){
    text(61,h?170:267,'\ue260',28,'white','Bravura')
    text(71,h?155:252,'\ue260',28,'white','Bravura')
   }
   text(tonic()===10?40:49,top+(h?30:10),h?'\ue050':'\ue062',40,'white','Bravura')
  }
  line(25,150,25,277,'white',2)
  svg+='<path d="M22 150 Q6 152 15 193 Q19 209 8 213 Q19 217 15 233 Q6 273 22 277 Q11 271 20 234 Q24 218 11 213 Q24 208 20 193 Q11 155 22 150" fill="white"/>'
  const accidentals=new Map()
  locations=rows.map((f,j)=>{
   const bar=barMap.get(f.bar),dx=barWidth/bar.frames.length
   const barLeft=85+(bar.order-start)*barWidth
   const span=ensemble?(lilacGrid[f.bar]??108.19)-bar.at:1
   const x=barLeft+(ensemble?22+(barWidth-44)*(f.at-bar.at)/span:(firstFrame+j-bar.first+.5)*dx)
   if(!j||rows[j-1].bar!==f.bar){
    accidentals.clear()
    line(barLeft,-32-headShift,barLeft,99,'#333c54');line(barLeft,150,barLeft,277)
    text(barLeft+9,-26-headShift,f.bar,11,'#9ba6c4')
   }
   if(!f.hit.length){
    text(x,17-headShift,f.ns.length?'延续上小节 · 保持':'休止',16,'#9fbbce')
    for(const h of [1,0])text(x,h?170:257,f.ns.some(n=>n.h===h)?'保持':'休止',15,ink[h])
   }
   for(let h of [1,0]){
    const notes=f.hit.filter(n=>n.h===h).sort((a,b)=>a.m-b.m)
    const ys=[]
    for(const [k,n] of notes.entries()){
     const pc=n.m%12,oct=Math.floor(n.m/12)-1,step=(ensemble?[0,0,1,1,2,3,3,4,4,5,5,6]:[0,1,1,2,2,3,4,4,5,5,6,6])[pc],sharp=[1,3,6,8,10].includes(pc)
     let y=staffY(n)
     const numY=(h?42:94)-40-headShift+(notes.length-1-2*k)*Math.min(10,22/notes.length)
     const pitch=(ensemble?names:flat)[pc]
     const size=Math.min(notes.length>2?12:15,Math.max(10,(dx-4)/2))
     svg+='<g class="fixedPitch" data-midi="'+n.m+'"><title>'+pitch+oct+'</title>'
     text(x,numY,pitch,size,ink[h])
     svg+='</g>'
     const top=h?150:237
     for(let z=top-10;z>=y;z-=10)line(x-10,z,x+10,z,'white')
     for(let z=top+50;z<=y;z+=10)line(x-10,z,x+10,z,'white')
     const accidentalKey=h+'-'+oct+'-'+step
     const wasFlat=accidentals.get(accidentalKey)??(tonic()===10&&(step===6||step===2))
     if(sharp!==wasFlat)text(x-13,y,sharp?(ensemble?'\ue262':'\ue260'):'\ue261',31,'white','Bravura')
     accidentals.set(accidentalKey,sharp)
     const q=n.beats??1
     const xx=ys.some(z=>Math.abs(z-y)===5)?x+10:x
     noteHeads.set(n,xx)
     text(xx,y,q>=3.8?'\ue0a2':q>=1.9?'\ue0a3':'\ue0a4',40,'white','Bravura')
     ys.push(y)
    }
    if(ys.length){
     const hi=Math.min(...ys),lo=Math.max(...ys),q=notes[0].beats??1
     const down=(hi+lo)/2<(h?170:257),sx=x+(down?-5.5:5.5),sy=down?lo+29:hi-29
     if(q<3.8)line(sx,down?hi:lo,sx,sy,'white',1.4)
     if(q<.8)text(sx+5,sy,q<.42?(down?'\ue243':'\ue242'):(down?'\ue241':'\ue240'),36,'white','Bravura')
    // Reserve separate rows above and below the ledger lines.
    const stacked=notes.length>1,colW=dx-2
    // Ascending pitch order: simultaneous notes share the onset x and stack vertically (higher note above) — both hands.
    const stepY=Math.min(20,56/notes.length)
    notes.forEach((n,i)=>{
     const deg=degrees[(n.m-tonic()+12)%12]
     const register=Math.floor((n.m-60+(tonic()>6?12-tonic():-tonic()))/12)
     const cx=x,cy=(h?71:312)+(stacked?((notes.length-1)/2-i)*stepY:0)
     const size=Math.min(stacked?stepY*.82:15,15,colW/(deg.length===2?1.32:.85))
     svg+='<g class="movableDegree" data-midi="'+n.m+'" data-hand="'+h+'">'
     text(cx,cy,deg,size,ink[h])
     const dots=Math.min(3,Math.abs(register))
     for(let j=0;j<dots;j++)svg+='<circle cx="'+(cx+(stacked?size*.71:0)+(j-(dots-1)/2)*3.6)+'" cy="'+(cy+(stacked?(register>0?-.74*size:1):(register>0?-size*.92:4)))+'" r="1.15" fill="'+ink[h]+'"/>'
     svg+='</g>'
    })
    if(notes.length===2){
     const info=intervalInfo(notes[1].m-notes[0].m)
     const full=info.name,shortTxt=info.degree
     const room=Math.max(12,dx-2),fits=room>=full.length*10.5+12
     const label=fits?full:shortTxt
     const pw=Math.max(18,Math.min(room,label.length*10.5+12))
     const by=h?124:291
     svg+='<g class="dyadTag" data-hand="'+h+'" data-interval="'+info.name+'" data-semitones="'+info.semitones+'"><title>'+handLabel(h)+'双音：'+info.name+'（'+noteLabel(notes[0])+'–'+noteLabel(notes[1])+'）</title><rect x="'+(x-pw/2).toFixed(1)+'" y="'+(by-11)+'" width="'+pw.toFixed(1)+'" height="16" rx="8" fill="'+(h?'#12292b':'#2c1c0d')+'" stroke="'+(h?'#3f837b':'#8d5a24')+'" stroke-width="1"/><text x="'+x.toFixed(1)+'" y="'+(by+1)+'" font-size="10.5" font-weight="600" fill="'+(h?'#8ff3df':'#ffbd7a')+'" text-anchor="middle">'+label+'</text></g>'
    }
    }
   }
   return x
  })
  // Dashed harmony frames around chord / both-hands onsets, with the chord name written beside them.
  let boxSvg=''
  rows.forEach((f,j)=>{
   const m=chordMomentInfo(f);if(!m)return
   const b=barMap.get(f.bar)
   const x=locations[j],ys=f.hit.map(staffY)
   const top=Math.min(...ys)-18,bot=Math.max(...ys)+18,h=Math.max(40,bot-top)
   const label=b&&b.degree?b.name:(m.notes>=3?'和弦':'双音')
   const col=m.both?'#ffd479':(m.hands[0]?'#c599ff':'#ffae68')
   const lw=[...label].reduce((a,c)=>a+(c.charCodeAt(0)>255?11:8),0),bw=Math.max(38,lw+16)
   boxSvg+='<g class="chordBox" data-frame="'+j+'" data-bar="'+f.bar+'" data-chord="'+label+'">'+
    '<rect x="'+(x-bw/2).toFixed(1)+'" y="'+top.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="8" fill="none" stroke="'+col+'" stroke-width="1.3" stroke-dasharray="5 4"/>'+
    '<text x="'+(x-bw/2+3).toFixed(1)+'" y="'+(top-5).toFixed(1)+'" font-size="11" font-weight="700" fill="'+col+'" stroke="#0b1016" stroke-width="2.8" paint-order="stroke" stroke-linejoin="round">'+label+'</text></g>'
  })
  svg+=boxSvg
  drawPedals(page,W,barWidth)
  const right=85+page.length*barWidth
  scoreRight=right
  line(right,-32-headShift,right,99,'#536379');line(right,150,right,277)
  ui.staff.innerHTML=svg+'<g class="touches" pointer-events="none"/><g class="chordFx" pointer-events="none"></g></g></svg>'
  litNotes='';fxStamp='';fxInfo=null;hotBoxIdx=-1
 }
 syncContour(barMap.get(currentBar))
 highlightBar(frames[index].bar)
 let left=locations[index-firstFrame]
 if(ensemble){
  const bar=barMap.get(currentBar),w=(scoreWidth-106)/capacity
  const fraction=(t-bar.at)/((lilacGrid[currentBar]??108.19)-bar.at)
  left=85+(bar.order-start)*w+22+(w-44)*Math.max(0,Math.min(1,fraction))
 }
 const held=frames[index].ns.filter(n=>n.t<=t&&t<(n.up??n.e))
 const stamp=index+':'+held.map(n=>n.m).join(',')
 if(stamp!==litNotes){
  litNotes=stamp
  ui.staff.querySelector('.touches').innerHTML=held.map(n=>{
   if(!noteHeads.has(n))return ''
   const y=staffY(n),color=ink[n.h]
   return '<circle cx="'+noteHeads.get(n)+'" cy="'+y+'" r="9" stroke="'+color+'" stroke-width="2" fill="'+color+'" fill-opacity=".14"/>'
  }).join('')
 }
 // Chord / both-hands moment: glow + ripple ring + badge on the score (one burst per onset).
 const hj=index-firstFrame
 if(hj!==hotBoxIdx){
  hotBoxIdx=hj
  const prevBox=ui.staff.querySelector('.chordBox.hot')
  if(prevBox)prevBox.classList.remove('hot')
  const curBox=ui.staff.querySelector('.chordBox[data-frame="'+hj+'"]')
  if(curBox)curBox.classList.add('hot')
 }
 const curFrame=frames[index],moment=chordMomentInfo(curFrame)
 const fxKey=moment?index+'|'+moment.notes+'|'+moment.hands.join(''):''
 if(fxKey!==fxStamp){
  fxStamp=fxKey
  const layer=ui.staff.querySelector('.chordFx')
  fxInfo=null
  if(layer){
   if(!moment)layer.innerHTML=''
   else{
    const x=locations[index-firstFrame]??0
    const chord=barMap.get(curFrame.bar)
    const color=moment.both?'#ffd479':(moment.hands[0]?'#c599ff':'#ffae68')
    const title=chord&&chord.degree?chord.name+' 和弦':'同时发声'
    const label=title+' · '+moment.handTxt
    const tw=[...label].reduce((a,c)=>a+(c.charCodeAt(0)>255?11.2:6.4),0),bw=Math.max(70,tw+22)
    const bx=Math.max(bw/2+6,Math.min(scoreWidth-bw/2-6,x))
    layer.innerHTML='<circle class="chordGlow" cx="'+x.toFixed(1)+'" cy="213" r="78" fill="url(#chordGlowGrad)"/>'+
     '<ellipse class="chordRing" cx="'+x.toFixed(1)+'" cy="213" rx="20" ry="62" fill="none" stroke="'+color+'" stroke-width="2.4"/>'+
     '<ellipse class="chordRing chordRing2" cx="'+x.toFixed(1)+'" cy="213" rx="20" ry="62" fill="none" stroke="'+color+'" stroke-width="1.4"/>'+
     '<g class="chordBadge"><rect x="'+(bx-bw/2).toFixed(1)+'" y="90" width="'+bw.toFixed(1)+'" height="21" rx="10.5" fill="#14130c" stroke="'+color+'" stroke-width="1.1"/><text x="'+bx.toFixed(1)+'" y="104.5" font-size="11" font-weight="700" fill="'+color+'" text-anchor="middle">'+label+'</text></g>'
    fxInfo={index,bar:curFrame.bar,label,color,notes:moment.notes,both:moment.both,hands:moment.hands}
   }
  }
 }
 ui.scan.style.left=(100*left/scoreWidth)+'%'
}
ui.paper.onclick=e=>{
 const rect=ui.paper.getBoundingClientRect(),x=(e.clientX-rect.left)*scoreWidth/rect.width
 const j=locations.reduce((a,b,i)=>Math.abs(b-x)<Math.abs(locations[a]-x)?i:a,0)
 if(x>=85&&x<=scoreRight)jump(pageFrames[j].at)
}
window.addEventListener('resize',pianoScore)
function glassHand(x,h,targets){
 const dir=h?1:-1,skin=0xb6d9ff
 function oval(px,py,pz,a,b,c){
  const m=mesh(moving,new T.SphereGeometry(1,22,14),skin,px,py,pz,.36)
  m.scale.set(a,b,c);return m
 }
 const palm=oval(x,-4.95,1.65,1.88,1.73,.68)
 palm.rotation.z=.14*dir
 oval(x+.3*dir,-7.1,1.63,1.18,1.85,.55)
 for(let i=0;i<5;i++){
  const root=v(x+dir*[-1.22,-.83,.02,.83,1.46][i],i?-3.96:-4.95,1.72)
  const end=targets[i]||v(x+dir*[-2.17,-1,.04,1,1.8][i],[-2.95,-1.4,-.91,-1.54,-2.19][i],1.34)
  let curve=new T.CatmullRomCurve3([root,root.clone().lerp(end,.46).add(v(dir*(i-2)*.12,.15,.46)),root.clone().lerp(end,.84).add(v(0,.15,.36)),end])
  const radius=i===4?.25:.32
  mesh(moving,new T.TubeGeometry(curve,18,radius,12,false),skin,0,0,0,.49)
  oval(end.x,end.y,end.z,radius,radius,radius)
  if(targets[i])mesh(moving,new T.TorusGeometry(.35,.034,8,32),h?R:L,end.x,end.y,end.z+.2)
 }
}

const barMap=new Map()
let shownBar=null
function analyzeBars(){
 barMap.clear();shownBar=null
 frames.forEach((f,i)=>{
  if(!barMap.has(f.bar))barMap.set(f.bar,{bar:f.bar,at:f.at,notes:[],frames:[],order:barMap.size,first:i})
  const b=barMap.get(f.bar)
  b.frames.push(f);b.notes.push(...(f.hit.length?f.hit:f.ns))
 })
 barOrder=[...barMap.values()]
 for(const select of [ui.barFrom,ui.barTo])select.replaceChildren(...barOrder.map(b=>new Option('第 '+b.bar+' 小节',b.bar)))
 barOrder.forEach((b,i)=>estimateBar(b,barOrder[i+1]?.at??frames.at(-1).hit.reduce((e,n)=>Math.max(e,n.e),0)))
 if(ensemble)barOrder.forEach(bandHarmony)
 if(teaching)barOrder.forEach(courseHarmony)
 colorBars(barOrder);buildContour()
}
function barStrip(page,barWidth,W){
 pageContour(page,barWidth,W)
 ui.bars.replaceChildren()
 page.forEach((b,i)=>{
  const bar=b.bar,button=document.createElement('button')
  button.style.left=100*(85+i*barWidth)/W+'%'
  button.style.width=100*barWidth/W+'%'
  button.dataset.bar=bar
  const number=document.createElement('small'),name=document.createElement('strong'),degree=document.createElement('span')
  number.textContent='第 '+bar+' 小节'
  name.textContent=b.name
  degree.textContent=b.degree?' · '+b.degree:''
  const cue=document.createElement('div'),role=document.createElement('b'),to=document.createElement('em')
  cue.className='listenCue';role.textContent=b.cue.role;to.textContent=b.cue.next
  button.dataset.tone=b.cue.tone
  cue.append(role,document.createTextNode(b.cue.feel),to)
  const rank=document.createElement('em')
  rank.className='numericDegree'
  if(b.degree)rank.textContent=degrees[(b.root-tonic()+12)%12].replace('♭','降')+'级'
  button.append(number,name,degree,rank,cue)
  button.title='第 '+bar+' 小节 · '+b.source+' · '+b.text
  button.onclick=e=>{if(!e.detail)jump(b.at)}
  ui.bars.append(button)
 })
 shownBar=null;markRange()
}
function highlightBar(bar){
 if(shownBar===bar)return
 shownBar=bar
 showPractice(bar)
 for(const el of ui.bars.children)el.classList.toggle('now',el.dataset.bar===String(bar))
 const b=barMap.get(bar)
 ui.barTheory.textContent='第 '+bar+' 小节　'+b.name+'　'+(b.degree||'')+'　'+b.text+'　·　'+b.source+' 推测'+(analysisMode&&b.degree?'　｜　'+functionHint(b):'')
}
// Debug / regression hooks for the score-side chord highlight.
window.__fretChordFx=()=>fxInfo
window.__fretChordBoxes=()=>[...document.querySelectorAll('.chordBox')].map(g=>({frame:+g.dataset.frame,bar:+g.dataset.bar,chord:g.dataset.chord,hot:g.classList.contains('hot'),dash:g.querySelector('rect')?.getAttribute('stroke-dasharray')}))
window.__fretChordMoments=()=>frames.filter(f=>chordMomentInfo(f)).map(f=>{const m=chordMomentInfo(f);return{bar:f.bar,at:f.at,notes:m.notes,hands:m.hands,both:m.both}})
