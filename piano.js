// One page contains complete onset groups; both notations use the same x coordinate.
const ink=['#ffae68','#c599ff']
let pageKey='',locations=[],scoreWidth=0,pageFrames=[],firstFrame=0,barOrder=[],scoreRight=0,chordSpans=[],shownTonesKey=''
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
// Spell each pitch once for the staff, the fixed-pitch row and the playing ring.
// First Love's leading tone in F♯ major is E♯ (white key F), not a natural F.
const sharpOrder=[3,0,4,1,5,2] // F C G D A E, counted from C=0
const threeFlats=key=>classic()&&(isMoon()?key===0:key===3)
function scoreFlats(key){
 if(isLuft())return key===8?4:key===10?2:0
 return classic()?.take&&!inC?Math.max(0,-classic().fifths):0
}
function firstSignature(key){
 if(isMoon()&&key===1)return 4
 if(!inC&&classic()?.recording&&classic().fifths>0)return classic().fifths
 return recording&&recordingSong==='first'?(key===6?6:key===7?1:0):0
}
function staffPitch(n){
 const pc=n.m%12,key=tonicAt(n.t),count=firstSignature(key)
 const sharpNames=ensemble||usesSharps(key)
 if(classic()){
  const pitch=(!inC&&n.spell)||(sharpNames?names:flat)[pc]
  const step='CDEFGAB'.indexOf(pitch[0])
  const raised=({'♯':1,'♭':-1,'𝄪':2,'♭♭':-2})[pitch.slice(1)]??0
  const altered=count?Number(sharpOrder.slice(0,count).includes(step)):[6,2,5,1,4,0].slice(0,threeFlats(key)?3:scoreFlats(key)).includes(step)?-1:0
  const octave=Math.floor((n.m-raised)/12)-1
  return {step,raised,altered,sharpNames:raised>0,pitch,octave}
 }
 const leading=count===6&&pc===5
 const step=leading?2:(sharpNames?[0,0,1,1,2,3,3,4,4,5,5,6]:[0,1,1,2,2,3,4,4,5,5,6,6])[pc]
 const raised=leading||[1,3,6,8,10].includes(pc)
 const altered=count?sharpOrder.slice(0,count).includes(step):isForest()&&key===1?[6,2,5,1,4].includes(step):key===10&&(step===6||step===2)
 return {step,raised,altered,sharpNames,pitch:leading?'E♯':(sharpNames?names:flat)[pc]}
}
function staffY(n){
 const {step,octave}=staffPitch(n)
 return (n.h?190:277)-5*(7*(octave??Math.floor(n.m/12)-1)+step-(n.h?30:18))
}
// Playback is linear in recording seconds within each printed measure.
// A grace note may need typesetting room. Moving a glyph must never change the clock.
let scorePage=[]
function staffTimeX(bar,time,width){
 const stop=bar.until??barOrder[bar.order+1]?.at??end
 const phase=Math.max(0,Math.min(1,(time-bar.at)/Math.max(.001,stop-bar.at)))
 const start=85+bar.column*width+20
 const span=width-(bar.column===scorePage.length-1?36:0)
 return start+span*phase
}
function layoutMeasure(bar,width){
 const xs=bar.frames.map(f=>staffTimeX(bar,f.at,width))
 // Pool only colliding neighbours. In a rapid turn leave a minimum gap,
 // centred on the actual attacks, without perturbing the rest of the bar.
 const minX=85+bar.column*width+19,maxX=85+(bar.column+1)*width-14
 const gap=Math.min(23,(maxX-minX)/Math.max(1,xs.length-1))
 const sets=[]
 xs.forEach((x,j)=>{
  let sum=x-j*gap,n=1
  while(sets.length&&sets.at(-1).mean>sum/n){
   const prev=sets.pop()
   sum+=prev.mean*prev.n;n+=prev.n
  }
  sets.push({mean:sum/n,n})
 })
 let j=0
 for(const {mean,n} of sets){
  const origin=Math.max(minX,Math.min(maxX-(xs.length-1)*gap,mean))
  for(let k=0;k<n;k++,j++)xs[j]=origin+j*gap
 }
 return xs
}
// A dense bar can span several screens. Give them equal *time*, including
// the tail, so the last few attacks cannot send the scan across a page in a flash.
function timedScreens(bar,width){
 const room=Math.max(490,width)-142
 if(bar.frames.length<=1+Math.floor(room/22))return null
 if(bar.screens?.width===width)return bar.screens
 const until=barOrder[bar.order+1]?.at??end
 const duration=until-bar.at
 if(duration<=0)return null
 const limit=1+Math.floor(room/17)
 let best
 // Prefer the smallest number of readable screens. Avoid a blank screen
 // during a long held note, even when the following turn is very dense.
 for(let count=2;count<=Math.min(bar.frames.length,Math.ceil(bar.frames.length/5));count++){
  const span=duration/count
  const cuts=[0]
  for(let i=1;i<count;i++){
   let j=cuts.at(-1)
   while(j<bar.frames.length&&bar.frames[j].at<bar.at+i*span)j++
   cuts.push(j)
  }
  cuts.push(bar.frames.length)
  const sizes=cuts.slice(1).map((n,i)=>n-cuts[i])
  if(sizes.includes(0))continue
  const peak=Math.max(...sizes)
  if(!best||peak<best.peak)best={width,span,cuts,count,peak}
  if(peak<=limit)break
 }
 bar.screens=best
 return best
}
function pianoScore(){
 if(!piano||index<0)return
 keyReadout()
 const width=ui.paper.clientWidth
 const compact=document.body.classList.contains('staffOff')&&!rightHandDemo()
 const paperH=compact?Math.max(96,ui.paper.clientHeight||140):0
 const fs=compact?Math.max(11.5,Math.min(20,paperH*.125)):18
 const lfs=compact?Math.max(9.5,Math.min(13.5,paperH*.078)):15
 const cy0=compact?{rp:Math.round(paperH*.15+lfs*.4),rd:Math.round(paperH*.37+fs*.32),ld:Math.round(paperH*.65+fs*.32),lp:Math.round(paperH*.86+lfs*.4)}:null
 const capacity=width<760||classic()&&(!isMoon()||width<1060)?1:2
 const currentBar=frames[index].bar,pageTonic=tonicAt(frames[index].at)
 const start=Math.floor(barMap.get(currentBar).order/capacity)*capacity
 const activeBar=barMap.get(currentBar)
 const screens=classic()&&capacity===1?timedScreens(activeBar,width):null
 const screen=screens?Math.max(0,Math.min(screens.count-1,Math.floor((t-activeBar.at)/screens.span))):0
 const key=[width,start,capacity,pageTonic,screen,compact?'c'+paperH:''].join('-')
 if(pageKey!==key){
  const page=barOrder.slice(start,start+capacity)
  if(screens){
   const skip=screens.cuts[screen],at=activeBar.at+screen*screens.span
   const chunk=activeBar.frames.slice(skip,screens.cuts[screen+1])
   page[0]={...activeBar,at,until:at+screens.span,first:activeBar.first+skip,frames:chunk}
  }
  scorePage=page.map((b,column)=>({...b,column}))
  const W=Math.max(capacity===1?490:840,width)
  const barWidth=(W-106)/capacity
  const rows=page.flatMap(b=>b.frames)
  scoreWidth=W;pageFrames=rows;firstFrame=page[0].first
  noteHeads.clear();pageKey=key;barStrip(page,barWidth,W)
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+(compact?'0 0 '+W+' '+paperH:'0 -56 '+W+' 496')+'" preserveAspectRatio="none" fill="#f2f4ff">'
  const text=(x,y,s,fs=15,col='#ecedf7',font='Microsoft YaHei,sans-serif')=>{svg+='<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+fs+'" font-family="'+font+'" text-anchor="middle">'+s+'</text>'}
  const line=(x,y,b,e,c='#787f96',w=1)=>{svg+='<path d="M'+x+' '+y+'L'+b+' '+e+'" stroke="'+c+'" stroke-width="'+w+'"/>'}
  const headShift=46
  if(compact){
   // 五线谱关闭：右手音名/首调、左手首调/音名四行直接相邻，一眼看完。
   text(39,Math.max(11,cy0.rp-lfs*1.55),'1 = '+pcLabel(pageTonic,frames[index].at),lfs*.85,'#cfd9ea')
   text(39,cy0.rp,'右手音名',lfs,ink[1]);text(39,cy0.rd,'右手首调',lfs,ink[1])
   text(39,cy0.ld,'左手首调',lfs,ink[0]);text(39,cy0.lp,'左手音名',lfs,ink[0])
   line(8,cy0.rp+lfs*.95,W-8,cy0.rp+lfs*.95,'#1d2c42')
   line(8,cy0.rd+lfs*.55,W-8,cy0.rd+lfs*.55,'#1d2c42')
  }else{
   text(39,19-headShift,'1 = '+pcLabel(pageTonic,frames[index].at),15);text(39,44-headShift,'右手音名',15,ink[1])
   if(!rightHandDemo())text(39,415,'左手音名',15,ink[0])
   text(39,111,'右手首调',15,ink[1])
   if(!rightHandDemo())text(39,362,'左手首调',15,ink[0])
   line(8,112-headShift,W-8,112-headShift,'#363d54')
  }
  svg+='<defs><radialGradient id="chordGlowGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff0bd" stop-opacity=".85"/><stop offset="52%" stop-color="#ffcf79" stop-opacity=".3"/><stop offset="100%" stop-color="#ffcf79" stop-opacity="0"/></radialGradient></defs>'
  svg+='<g transform="translate(0 '+(compact?0:40)+')">'
  if(!compact){
  for(let h of rightHandDemo()?[1]:[0,1]){
   const top=h?150:237
   for(let k=0;k<5;k++)line(25,top+k*10,85+page.length*barWidth,top+k*10,'#858ba0')
   if(pageTonic===10){
    text(61,h?170:267,'\ue260',28,'white','Bravura')
    text(71,h?155:252,'\ue260',28,'white','Bravura')
   }
   const extraFlats=pageTonic===10?0:scoreFlats(pageTonic)
   if(isForest()&&pageTonic===1||threeFlats(pageTonic)||extraFlats){
    const steps=h?[4,1,5,2,6,3]:[6,3,7,4,8,5]
    steps.slice(0,threeFlats(pageTonic)?3:extraFlats||5).forEach((step,k)=>text(54+k*6,top+step*5,'\ue260',26,'white','Bravura'))
   }
   const count=firstSignature(pageTonic)
   if(count){
    // The accidental columns stay in the existing gutter so bars and pedals remain aligned.
    svg+='<g class="firstSignature" data-hand="'+h+'">'
    const steps=h?[0,3,-1,2,5,1]:[2,5,1,4,7,3]
    for(let k=0;k<count;k++)text(54+k*5.45,top+steps[k]*5,'\ue262',24,'white','Bravura')
    svg+='</g>'
   }
   text(count||threeFlats(pageTonic)||extraFlats||isForest()&&pageTonic===1?38:pageTonic===10?40:49,top+(h?30:10),h?'\ue050':'\ue062',40,'white','Bravura')
  }
  line(25,150,25,rightHandDemo()?190:277,'white',2)
  if(!rightHandDemo())svg+='<path d="M22 150 Q6 152 15 193 Q19 209 8 213 Q19 217 15 233 Q6 273 22 277 Q11 271 20 234 Q24 218 11 213 Q24 208 20 193 Q11 155 22 150" fill="white"/>'
  }
  const accidentals=new Map()
  // Auto layout: interval pills and chord names never overlap each other or the note text above/below the staff.
  const occupied=[],dyadJobs=[],boxList=[]
  const clash=(a,b,pad=1)=>a.x0-pad<b.x1&&b.x0-pad<a.x1&&a.y0-pad<b.y1&&b.y0-pad<a.y1
  const textW=(s,fs)=>[...s].reduce((n,c)=>n+(c.charCodeAt(0)>255?fs:fs*.68),0)
  const overlapArea=(a,list)=>{let s=0;for(const o of list){const w=Math.min(a.x1,o.x1)-Math.max(a.x0,o.x0),h=Math.min(a.y1,o.y1)-Math.max(a.y0,o.y0);if(w>0&&h>0)s+=w*h}return s}
  const fitLabel=(cands,extra)=>{
   let pick=null,score=Infinity
   for(const c of cands){
    const r={x0:c.x-1.5,x1:c.x+c.w+1.5,y0:c.y-10.5,y1:c.y+3.5}
    const pen=overlapArea(r,occupied)+overlapArea(r,extra)
    if(pen<=0)return {c,r}
    if(pen<score){score=pen;pick={c,r}}
   }
   return pick
  }
  locations=compact?rows.map((f,j)=>{
   const bar=page[barMap.get(f.bar).order-start],barLeft=85+(bar.order-start)*barWidth
   return barLeft+(firstFrame+j-bar.first+.5)*(barWidth/bar.frames.length)
  }):classic()?scorePage.flatMap(b=>layoutMeasure(b,barWidth)):rows.map((f,j)=>{
   const bar=page[barMap.get(f.bar).order-start],barLeft=85+(bar.order-start)*barWidth
   if(trackGrid()&&!classic())return barLeft+22+(barWidth-44)*(f.at-bar.at)/(nextGridTime(f.bar)-bar.at)
   return barLeft+(firstFrame+j-bar.first+.5)*(barWidth/bar.frames.length)
  })
  if(!compact&&isMoon()){
   // The same triplet can cross staves. Mark its three attack columns once.
   for(const bar of page){
    for(let beat=0;beat<4;beat++){
     const xs=bar.frames.filter(f=>f.hit.some(n=>inMoonLayer(n,'arp'))&&
      Math.floor(classicPulseAt(classicBar(bar.bar),f.at)/3)===beat)
      .map(f=>locations[rows.indexOf(f)])
     if(xs.length!==3)continue
     const [l,c,r]=xs
     svg+='<g class="triplet">'
     line(l,109,l,105);line(l,105,c-8,105);line(c+8,105,r,105);line(r,105,r,109)
     text(c,109,'3',11,'#93b0cd')
     svg+='</g>'
    }
   }
  }
  const halfF=rows.map(f=>[0,1].map(h=>{const ns=f.hit.filter(n=>n.h===h);return ns.length?Math.max(...ns.map(n=>textW(degrees[(n.m-tonicAt(f.at)+12)%12],1)/2)):0}))
  rows.forEach((f,j)=>{
   const bar=page[barMap.get(f.bar).order-start],dx=barWidth/bar.frames.length
   const barLeft=85+(bar.order-start)*barWidth
   const x=locations[j]
   const chordEv=chordSpanAt(f.at)
   const gap=Math.min(j?Math.abs(x-locations[j-1]):Infinity,j+1<rows.length?Math.abs(locations[j+1]-x):Infinity)
   if(!j||rows[j-1].bar!==f.bar){
    accidentals.clear()
    if(compact)line(barLeft,5,barLeft,paperH-3,'#1e2e44')
    else{
     line(barLeft,-32-headShift,barLeft,99,'#333c54');line(barLeft,150,barLeft,rightHandDemo()?190:277)
     text(barLeft+9,-36-headShift,screens?f.bar+' · '+(screen+1)+' / '+screens.count:f.bar,11,'#9ba6c4')
    }
   }
   if(!f.hit.length&&!compact){
    for(const h of [1,0])text(x,h?170:257,f.ns.some(n=>n.h===h)?'保持':'休止',15,ink[h])
   }
   for(let h of [1,0]){
    const notes=f.hit.filter(n=>n.h===h).sort((a,b)=>a.m-b.m)
    const ys=[]
    for(const [k,n] of notes.entries()){
     const {step,raised,altered,sharpNames,pitch,octave}=staffPitch(n),oct=octave??Math.floor(n.m/12)-1
     const y=staffY(n)
     const numY=compact?cy0[h?'rp':'lp']+(notes.length-1-2*k)*Math.min(fs*.7,Math.max(fs*.4,fs*1.5/notes.length)):
      classic()&&!h?381+(notes.length-1-2*k)*Math.min(10,17/Math.max(1,notes.length-1)):
      (h?42:461)-40-headShift+(notes.length-1-2*k)*Math.min(13,Math.max(6.5,28/notes.length))
     const sizeB=compact?Math.min(notes.length>3?fs*.64:notes.length>2?fs*.74:fs,fs,Math.max(9,(dx-2)/1.9),Number.isFinite(gap)?Math.max(9,(gap-2.2)/.98):99):
      Math.min(notes.length>3?10.5:notes.length>2?12.5:18,Math.max(10.5,(dx-2)/1.75),Number.isFinite(gap)?Math.max(10,(gap-2.2)/.98):99)
     const size=sizeB
     const pwNum=textW(pitch,size)
     occupied.push({x0:x-pwNum/2-1.5,x1:x+pwNum/2+1.5,y0:numY-size*1.02,y1:numY+size*.3})
     svg+='<g class="fixedPitch" data-midi="'+n.m+'">'
     svg+='<title>'+pitch+oct+'</title>'
     text(x,numY,pitch,size,ink[h])
     svg+='</g>'
     if(!compact){
      const top=h?150:237
      for(let z=top-10;z>=y;z-=10)line(x-10,z,x+10,z,'white')
      for(let z=top+50;z<=y;z+=10)line(x-10,z,x+10,z,'white')
      const accidentalKey=h+'-'+oct+'-'+step
      const previous=accidentals.get(accidentalKey)??altered
      if(raised!==previous)text(x-13,y,raised===2?'\ue263':raised===-2?'\ue264':raised?(sharpNames?'\ue262':'\ue260'):'\ue261',31,'white','Bravura')
      accidentals.set(accidentalKey,raised)
      const q=n.beats??1
      const xx=ys.some(z=>Math.abs(z-y)===5)?x+10:x
      noteHeads.set(n,xx)
      text(xx,y,q>=3.8?'\ue0a2':q>=1.9?'\ue0a3':'\ue0a4',40,'white','Bravura')
      if(classic()&&[.1875,.375,.75,1.5,3,3.5].includes(q)){
       const dotY=y-((y-top)%10===0?5:0)
       for(let d=0;d<(q===3.5?2:1);d++)svg+='<circle class="durationDot" cx="'+(xx+10+5*d)+'" cy="'+dotY+'" r="1.65" fill="white"/>'
      }
     }
     ys.push(y)
    }
    if(ys.length){
     const hi=Math.min(...ys),lo=Math.max(...ys)
     const drawStem=(ns,down)=>{
      const q=ns[0].beats??1
      if(q>=3.8)return
      const top=Math.min(...ns.map(staffY)),bottom=Math.max(...ns.map(staffY))
      const sx=x+(down?-5.5:5.5),sy=down?bottom+29:top-29
      line(sx,down?top:bottom,sx,sy,'white',1.4)
      const triplet=isMoon()&&inMoonLayer(ns[0],'arp')
      const flags=triplet?(q<.5?1:0):q<.21&&classic()?3:q<.42?2:q<.8?1:0
      if(flags)text(sx+5,sy,String.fromCodePoint(0xe240+2*(flags-1)+Number(down)),36,'white','Bravura')
     }
     if(!compact){
     if(isMoon()&&ui.moonLayer.value==='all'&&notes.some(n=>n.arp)){
      drawStem(notes,false)
      for(const n of notes)if(n.arp)drawStem([{...n,...n.arp,h:n.h}],true)
     }else if(classic()&&notes.some(n=>n.beats!==notes[0].beats)){
      const lower=notes.filter(n=>n.beats===notes[0].beats)
      drawStem(lower,true);drawStem(notes.filter(n=>!lower.includes(n)),false)
     }else drawStem(notes,(hi+lo)/2<(h?170:257))
     }
    // Reserve separate rows above and below the ledger lines.
    const stacked=notes.length>1,colW=dx-2
    // Ascending pitch order: simultaneous notes share the onset x and stack vertically (higher note above) — both hands.
    const stepY=compact?fs*(notes.length===2?.98:notes.length===3?.74:Math.min(.6,2.1/notes.length)):notes.length===2?24:notes.length===3?18:Math.min(16,56/notes.length)
    let degBox=null
    const nf=Math.max(halfF[j-1]?.[h]||0,halfF[j+1]?.[h]||0)
    const dGapCap=Number.isFinite(gap)?(gap-3-nf*18)/(halfF[j][h]||.85):99
    notes.forEach((n,i)=>{
     const tk=tonicAt(n.t),deg=degrees[(n.m-tk+12)%12]
     const register=Math.floor((n.m-60+(tk>6?12-tk:-tk))/12)
     const lowOctave=classic()&&!h&&lo>=292
     const cx=x,cy=(compact?(h?cy0.rd:cy0.ld):(h?71:lowOctave?338:322))+(stacked?((notes.length-1)/2-i)*(compact?stepY:(lowOctave?14:stepY)):0)
     const size=Math.min(compact?Math.min(fs*.92,stacked?stepY*.82:fs):(lowOctave&&stacked?11:stacked?stepY*.76:18),compact?fs:18,colW/(deg.length===2?1.32:.85),Math.max(compact?9:9.5,dGapCap))
     svg+='<g class="movableDegree" data-midi="'+n.m+'" data-hand="'+h+'">'
     text(cx,cy,deg,size,ink[h])
     const dots=Math.min(3,Math.abs(register))
     for(let j=0;j<dots;j++)svg+='<circle cx="'+(cx+(stacked?size*.71:0)+(j-(dots-1)/2)*3.6)+'" cy="'+(cy+(stacked?(register>0?-.74*size:1):(register>0?-size*.92:4)))+'" r="1.15" fill="'+ink[h]+'"/>'
     svg+='</g>'
     const dw=textW(deg,size)/2,dx1=dots?cx+(stacked?size*.71:0)+((dots-1)/2)*3.6+size*.5:cx+dw
     const b={x0:cx-dw-1,x1:Math.max(cx+dw,dx1)+1,y0:cy-size*1.02,y1:cy+size*.3}
     degBox=degBox?{x0:Math.min(degBox.x0,b.x0),x1:Math.max(degBox.x1,b.x1),y0:Math.min(degBox.y0,b.y0),y1:Math.max(degBox.y1,b.y1)}:b
    })
    if(degBox)occupied.push({x0:degBox.x0-1,x1:degBox.x1+1,y0:degBox.y0-1,y1:degBox.y1+1})
    if(notes.length===2){
     const info=intervalInfo(notes[1].m-notes[0].m)
     const full=info.name,shortTxt=info.degree
     const room=Math.max(12,dx-2),fits=room>=full.length*10.5+12
     const label=fits?full:shortTxt
     const pw=Math.max(18,Math.min(room,label.length*10.5+12))
     // Compact mode circles the movable-do digits instead of staff noteheads.
     const cmp=compact?{hiY:cy0[h?'rd':'ld']-stepY/2,loY:cy0[h?'rd':'ld']+stepY/2,rx:0,ry:fs*.62}:null
     dyadJobs.push({x,pw,label,h,info,hi:notes[1].m,lo:notes[0].m,cmp})
    }
    }
   }
  })
  // Interval pills: right hand stays above the treble staff; left hand sits between the bass staff and its numbers.
  // If a lane is occupied (stacked digits, neighbour labels), step the pill to the next free lane.
  let dyadSvg=''
  for(const job of dyadJobs){
   const {x,pw,label,h,info,hi,lo,cmp}=job
   // Compact mode: circle the two movable-do digits and hang the interval
   // label above or below the pair, whichever lane is free.
   if(cmp){
    const {hiY,loY,ry}=cmp
    const rPad=Math.max(11,pw*.42)
    const tag=(cx,cy,rx)=>'<ellipse cx="'+cx.toFixed(1)+'" cy="'+cy.toFixed(1)+'" rx="'+rx.toFixed(1)+'" ry="'+ry.toFixed(1)+'" fill="none" stroke="'+(h?'#3f837b':'#8d5a24')+'" stroke-width="1.3"/>'
    dyadSvg+='<g class="dyadCirc" data-hand="'+h+'" data-interval="'+info.name+'" data-semitones="'+info.semitones+'"><title>'+handLabel(h)+'双音：'+info.name+'（'+noteLabel(lo)+'–'+noteLabel(hi)+'）</title>'+tag(x,hiY,rPad)+tag(x,loY,rPad)+'</g>'
    // iPad：标签写在数字对侧面（先右后左），上下变紧时不再挤占音名行。
    const midY=(hiY+loY)/2
    const sideBox=cx=>({x0:cx-pw/2-1.5,x1:cx+pw/2+1.5,y0:midY-9,y1:midY+9})
    let cx=x+rPad+pw/2+4
    if(overlapArea(sideBox(cx),occupied)>0){
     cx=x-rPad-pw/2-4
     if(overlapArea(sideBox(cx),occupied)>0)cx=null
    }
    let by
    if(cx==null){
     const lanes=[loY+ry+9,hiY-ry-9]
     by=lanes[0];let bestPen=Infinity
     for(const y of lanes){
      const r={x0:x-pw/2-1.5,x1:x+pw/2+1.5,y0:y-9,y1:y+9}
      const pen=overlapArea(r,occupied)
      if(pen<=0){by=y;bestPen=0;break}
      if(pen<bestPen){bestPen=pen;by=y}
     }
     if(bestPen>0)by=loY+ry+9
     cx=x
    }else by=midY
    occupied.push({x0:cx-pw/2-1,x1:cx+pw/2+1,y0:by-10,y1:by+10})
    dyadSvg+='<g class="dyadTag" data-hand="'+h+'" data-interval="'+info.name+'" data-semitones="'+info.semitones+'"><rect x="'+(cx-pw/2).toFixed(1)+'" y="'+(by-9.5).toFixed(1)+'" width="'+pw.toFixed(1)+'" height="15" rx="7.5" fill="'+(h?'#12292b':'#2c1c0d')+'" stroke="'+(h?'#3f837b':'#8d5a24')+'" stroke-width="1"/><text x="'+cx.toFixed(1)+'" y="'+(by+3).toFixed(1)+'" font-size="10.5" font-weight="600" fill="'+(h?'#8ff3df':'#ffbd7a')+'" text-anchor="middle">'+label+'</text></g>'
    continue
   }
   const bases=h?[124,139,154,169,184]:[291,286,281,276,271,266,261,256,251,246]
   let by=bases[0],bestPen=Infinity
   for(const y of bases){
    const r={x0:x-pw/2-1.5,x1:x+pw/2+1.5,y0:y-12.5,y1:y+6}
    const pen=overlapArea(r,occupied)+overlapArea(r,[{x0:-9999,x1:9999,y0:96,y1:123}])
    if(pen<=0){by=y;bestPen=0;break}
    if(pen<bestPen){bestPen=pen;by=y}
   }
   occupied.push({x0:x-pw/2-1,x1:x+pw/2+1,y0:by-11,y1:by+5})
   dyadSvg+='<g class="dyadTag" data-hand="'+h+'" data-interval="'+info.name+'" data-semitones="'+info.semitones+'"><title>'+handLabel(h)+'双音：'+info.name+'（'+noteLabel(lo)+'–'+noteLabel(hi)+'）</title><rect x="'+(x-pw/2).toFixed(1)+'" y="'+(by-11)+'" width="'+pw.toFixed(1)+'" height="16" rx="8" fill="'+(h?'#12292b':'#2c1c0d')+'" stroke="'+(h?'#3f837b':'#8d5a24')+'" stroke-width="1"/><text x="'+x.toFixed(1)+'" y="'+(by+1)+'" font-size="10.5" font-weight="600" fill="'+(h?'#8ff3df':'#ffbd7a')+'" text-anchor="middle">'+label+'</text></g>'
  }
  // Dashed harmony frames around chord / both-hands onsets, with the chord name written beside them.
  if(!compact)rows.forEach((f,j)=>{
   const m=chordMomentInfo(f);if(!m)return
   const b=barMap.get(f.bar)
   const x=locations[j],ys=f.hit.map(staffY)
   const top=Math.min(...ys)-20,bot=Math.max(...ys)+18,h=Math.max(40,bot-top)
   const label=classic()?classicChordAt(f.bar,f.at).name:b&&b.degree?b.name:(m.notes>=3?'和弦':'双音')
   const col=m.both?'#ffd479':(m.hands[0]?'#c599ff':'#ffae68')
   const lw=[...label].reduce((a,c)=>a+(c.charCodeAt(0)>255?11:8),0),bw=Math.max(38,lw+16)
   boxList.push({j,frame:f,x,top,bot,h,label,col,lw,bw})
  })
  // Chord names: prefer above the box; when an interval pill is in the way, slide inside the box top,
  // then try either side / a higher lane — the first non-overlapping spot wins, else the least-overlapping one.
  const boxRects=boxList.map(b=>({x0:b.x-b.bw/2-1,x1:b.x+b.bw/2+1,y0:b.top-1,y1:b.bot+1}))
  const badgeLane={x0:-9999,x1:9999,y0:96,y1:123}
  const pageWalls=[{x0:-9999,x1:6,y0:-9999,y1:9999},{x0:W-6,x1:9999,y0:-9999,y1:9999},{x0:-9999,x1:9999,y0:-9999,y1:-22},{x0:-9999,x1:9999,y0:380,y1:9999}]
  let boxSvg=''
  boxList.forEach((b,bi)=>{
   const {x,top,bot,h,label,col,lw,bw}=b
   const L=x-bw/2,R=x+bw/2
   const cands=[
    {n:'above',x:L+3,y:top-5},
    {n:'inside',x:L+4,y:top+11.5},
    {n:'insideRight',x:R-4-lw,y:top+11.5},
    {n:'insideMid',x:x-lw/2,y:top+11.5},
    {n:'aboveMid',x:x-lw/2,y:top-5},
    {n:'aboveRight',x:R-3-lw,y:top-5},
    {n:'right',x:R+7,y:top+11.5},
    {n:'left',x:L-7-lw,y:top+11.5},
    {n:'rightAbove',x:R+7,y:top-5},
    {n:'leftAbove',x:L-7-lw,y:top-5},
    {n:'rightMid',x:R+7,y:top+28},
    {n:'leftMid',x:L-7-lw,y:top+28},
    {n:'raised1',x:L+3,y:top-19},
    {n:'raised2',x:L+3,y:top-33},
    {n:'raised3',x:L+3,y:top-47},
    {n:'raised4',x:L+3,y:top-61},
    {n:'raisedMid1',x:x-lw/2-10,y:top-19},
    {n:'raisedMid2',x:x-lw/2-10,y:top-33},
    {n:'raisedMid3',x:x-lw/2-10,y:top-47},
    {n:'raisedMid4',x:x-lw/2-10,y:top-61},
    {n:'belowLeft',x:L+3,y:bot+13},
    {n:'belowRight',x:R-3-lw,y:bot+13},
    {n:'belowMid',x:x-lw/2,y:bot+13}
   ].map(c=>({...c,w:lw}))
   const extra=[badgeLane,...boxRects.filter((_,k)=>k!==bi),...pageWalls]
   const pick=fitLabel(cands,extra)
   occupied.push(pick.r)
   boxSvg+='<g class="chordBox" data-frame="'+b.j+'" data-bar="'+b.frame.bar+'" data-chord="'+label+'" data-label-place="'+pick.c.n+'">'+
    '<rect x="'+L.toFixed(1)+'" y="'+top.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="8" fill="none" stroke="'+col+'" stroke-width="1.3" stroke-dasharray="5 4"/>'+
    '<text class="chordName" x="'+pick.c.x.toFixed(1)+'" y="'+pick.c.y.toFixed(1)+'" font-size="11" font-weight="700" fill="'+col+'" stroke="#0b1016" stroke-width="2.8" paint-order="stroke" stroke-linejoin="round">'+label+'</text></g>'
  })
  // Dynamics are applied to playback only (expression.cjs). The staff no longer
  // prints p/pp/mp/mf/f or crescendo/decrescendo hairpins above the right hand.
  const dynSvg=''
  svg+=boxSvg+dynSvg+dyadSvg
  if(rightHandDemo()){
   // The teacher's real attack intervals are more useful than an empty bass staff.
   const ms=rows.map((f,j)=>Math.round(1000*((frames[firstFrame+j+1]?.at??f.at)-f.at)))
   const longest=Math.max(1,...ms)
   line(20,235,W-24,235,'#24394b')
   text(58,264,'原速间隔',14,'#83e6d6')
   text(198,264,'到下一个音的时间（毫秒）',12,'#a2b5cd')
   line(85,352,W-21,352,'#405264')
   rows.forEach((f,j)=>{
    const height=ms[j]*62/longest,x=locations[j],w=Math.min(22,barWidth/page[0].frames.length*.4)
    svg+='<g class="clipGap" data-frame="'+j+'">'
    if(ms[j])svg+='<rect x="'+(x-w/2)+'" y="'+(352-height)+'" width="'+w+'" height="'+height+'" rx="2" fill="#3d7e85"/>'
    text(x,375,ms[j]||'尾音',12,'#abc4d7')
    svg+='</g>'
   })
  }
  if(!compact)drawPedals(page,W,barWidth)
  const right=85+page.length*barWidth
  scoreRight=right
  if(!compact){line(right,-32-headShift,right,99,'#536379');line(right,150,right,rightHandDemo()?190:277)}
  ui.staff.innerHTML=svg+'<g class="touches" pointer-events="none"/><g class="chordFx" pointer-events="none"></g></g></svg>'
  litNotes='';fxStamp='';fxInfo=null;hotBoxIdx=-1
 }
 highlightBar(frames[index].bar)
 const compactNow=document.body.classList.contains("staffOff")&&!rightHandDemo()
 let left=locations[index-firstFrame]
 if(classic()){
  left=staffTimeX(scorePage[activeBar.order-start],t,(scoreWidth-106)/capacity)
 }else if(trackGrid()){
  const bar=barMap.get(currentBar),w=(scoreWidth-106)/capacity
  const fraction=(t-bar.at)/(nextGridTime(currentBar)-bar.at)
  left=85+(bar.order-start)*w+22+(w-44)*Math.max(0,Math.min(1,fraction))
 }
 const held=frames[index].ns.filter(n=>n.t<=t&&t<(n.up??n.e))
 const stamp=index+':'+held.map(n=>n.m).join(',')
 if(stamp!==litNotes){
  litNotes=stamp
  if(rightHandDemo()){
   ui.staff.querySelector('.clipGap.active')?.classList.remove('active')
   if(held.length)ui.staff.querySelector('.clipGap[data-frame="'+(index-firstFrame)+'"]')?.classList.add('active')
  }
  if(!compactNow)ui.staff.querySelector('.touches').innerHTML=held.map(n=>{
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
 const curFrame=frames[index],moment=hj<0?null:chordMomentInfo(curFrame)
 const fxKey=moment?index+'|'+moment.notes+'|'+moment.hands.join(''):''
 if(fxKey!==fxStamp){
  fxStamp=fxKey
  const layer=ui.staff.querySelector('.chordFx')
  fxInfo=null
  if(layer){
   if(!moment||compactNow)layer.innerHTML=''
   else{
    const x=locations[index-firstFrame]??0
    const chord=barMap.get(curFrame.bar)
    const color=moment.both?'#ffd479':(moment.hands[0]?'#c599ff':'#ffae68')
    const title=chord&&chord.degree?(classic()?classicChordAt(curFrame.bar,curFrame.at).name:chord.name)+' 和弦':'同时发声'
    const label=title+' · '+moment.handTxt
    const tw=[...label].reduce((a,c)=>a+(c.charCodeAt(0)>255?11.2:6.4),0),bw=Math.max(70,tw+22)
    const bx=Math.max(bw/2+6,Math.min(scoreWidth-bw/2-6,x))
    layer.innerHTML='<circle class="chordGlow" cx="'+x.toFixed(1)+'" cy="213" r="78" fill="url(#chordGlowGrad)"/>'+
     '<ellipse class="chordRing" cx="'+x.toFixed(1)+'" cy="213" rx="20" ry="62" fill="none" stroke="'+color+'" stroke-width="2.4"/>'+
     '<ellipse class="chordRing chordRing2" cx="'+x.toFixed(1)+'" cy="213" rx="20" ry="62" fill="none" stroke="'+color+'" stroke-width="1.4"/>'+
     '<g class="chordBadge" transform="translate(0 '+(isMoon()?-81:0)+')"><rect x="'+(bx-bw/2).toFixed(1)+'" y="100" width="'+bw.toFixed(1)+'" height="21" rx="10.5" fill="#14130c" stroke="'+color+'" stroke-width="1.1"/><text x="'+bx.toFixed(1)+'" y="114.5" font-size="11" font-weight="700" fill="'+color+'" text-anchor="middle">'+label+'</text></g>'
    fxInfo={index,bar:curFrame.bar,label,color,notes:moment.notes,both:moment.both,hands:moment.hands}
   }
  }
 }
 ui.scan.style.left=(100*left/scoreWidth)+'%'
}
ui.paper.onclick=e=>{
 if(typeof strOpen!=='undefined'&&strOpen){strClick(e);return}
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

import {createChordRail} from './chordrail.js'
const chordRail=createChordRail(ui.bars,(at,bar)=>loopChordBy(bar,at))
const barMap=new Map()
let shownBar=null
function railCuts(b,stop){
 // Gather real change times, then query the same active harmony used by the
 // score. Older Chopin clips count three subdivisions per beat from firstPulse.
 if(classic()){
  const row=classicBar(b.bar)
  const ticks=row.changes?.map(c=>c.at)??row.chordTimes??
   (row.pulse||[]).filter((_,i)=>(i+(row.firstPulse??0))%3===0)
  return [b.at,...ticks.filter(at=>at>b.at+.0005&&at<stop)].map(at=>{
   const p=classicChordAt(b.bar,at)
   return {at,chord:p.name,root:(p.root+shiftAt(at)+12)%12,suffix:p.suffix}
  })
 }
 if(teaching){
  const i=courseStart+b.bar-1
  return [0,6].filter(j=>b.at+j*.325<stop).map(j=>{
   const at=b.at+j*.325,chord=chordLabel(courseName(i,j))
   return {at,chord,...parseChord(chord.replaceAll('♯','#').replaceAll('♭','b'))}
  })
 }
 if(recording&&recordingSong==='first'){
  // The video labels have 0.1 s precision. Snap near-bar labels to the bar
  // edge rather than showing a fleeting duplicate from the preceding bar.
  const cuts=[b.at,...firstChords.segments.map(s=>s[0]).filter(at=>at>b.at+.16&&at<stop-.16)]
  return cuts.map((at,i)=>{
   const raw=videoChordAt(at,cuts[i+1]??stop),p=raw&&parseChord(raw)
   if(!p)return {at,chord:b.name,root:b.root,suffix:b.suffix}
   return {at,chord:chordDisplay(p,shiftAt(at)),root:(p.root+shiftAt(at)+12)%12,suffix:p.suffix}
  })
 }
 return [{at:b.at,chord:b.name,root:b.root,suffix:b.suffix}]
}
function railEvents(){
 return barOrder.flatMap((b,i)=>{
  const stop=barOrder[i+1]?.at??end
  // Consecutive identical estimates within this measure represent one hold.
  // Reset at every bar line, including two measures of the very same chord.
  const cuts=railCuts(b,stop).filter((c,j,a)=>c.at<stop&&(!j||c.chord!==a[j-1].chord))
  if(classic()&&cuts.length>1)b.text='本小节 '+cuts.map(c=>c.chord).join(' → ')+'。'
  return cuts.map((item,j)=>{
   const {root,suffix,at}=item,key=tonicAt(at)
   const degree=Number.isFinite(root)?roman(root,suffix||'',key):''
   const rankText=degree?degrees[(root-key+12)%12].replace('♭','降')+'级':''
   const position=cuts.length>1?(j+1)+'/'+cuts.length:''
   return {...item,bar:b.bar,stop:cuts[j+1]?.at??stop,degree,rankText,position,source:b.source}
  })
 })
}
function analyzeBars(){
 barMap.clear();shownBar=null;shownTonesKey=''
 // 全曲音符时间序列：外音类型要看这个音在旋律前后走了什么路。
 const melodySeq=[]
 for(const f of frames)for(const n of f.hit)melodySeq.push({t:f.at,m:n.m})
 melodySeq.sort((a,b)=>a.t-b.t||a.m-b.m)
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
 colorBars(barOrder)
 const events=railEvents()
 const withNotes=events.map((item,i)=>{
  const parsed=parseChord(String(item.chord||'').replaceAll('♯','#').replaceAll('♭','b'))
  const root=Number.isFinite(item.root)?item.root:(parsed?parsed.root:-1)
  const suffix=item.suffix??(parsed?parsed.suffix:'')
  const bass=Number.isFinite(item.bass)?item.bass:(parsed&&parsed.bass!=null?parsed.bass:null)
  const info=chordToneInfo(item.chord,root,suffix,bass)
  const pcSet=new Set(info.pcs)
  const bar=barMap.get(item.bar)
  const hits=bar?bar.frames.filter(f=>f.at>=item.at-.002&&f.at<item.stop-.002).flatMap(f=>f.hit):[]
  const toneMidis=[...new Set(hits.filter(n=>pcSet.has(n.m%12)).map(n=>n.m))].sort((a,b)=>a-b)
  const outsideMidis=[...new Set(hits.filter(n=>!pcSet.has(n.m%12)).map(n=>n.m))].sort((a,b)=>a-b)
  // Only notes actually scored in this chord's bar, one entry per pitch class
  // (no octave repeats), spelled the way the chord is written.
  const uniqPc=arr=>{const out=[],seen=new Set();for(const m of arr){const pc=((m%12)+12)%12;if(!seen.has(pc)){seen.add(pc);out.push(pc)}}return out}
  const outsidePcs=uniqPc(outsideMidis)
  // Columns always start from the chord root (root, third, fifth, seventh…): the
  // leftmost note is the chord's own root in the current key. A slash bass that is
  // not a chord tone is prepended as one extra leftmost column in its own colour.
  const present=new Set(uniqPc(toneMidis))
  const base=chordToneInfo(item.chord,root,suffix,null)
  const bassPc=Number.isFinite(bass)&&bass>=0?((bass%12)+12)%12:null
  const slashBass=bassPc!=null&&root>=0&&bassPc!==((root%12)+12)%12
  const bassExtra=slashBass&&present.has(bassPc)&&!base.pcs.includes(bassPc)
  const tonePcs=[...(bassExtra?[bassPc]:[]),...base.pcs.filter(pc=>present.has(pc))]
  const toneBassIndex=slashBass&&present.has(bassPc)?tonePcs.indexOf(bassPc):-1
  const toneLabels=tonePcs.map(pc=>{const i=base.pcs.indexOf(pc);return i>=0?base.names[i]:pcLabel(pc,item.at)})
  const outsideLabels=outsidePcs.map(pc=>pcLabel(pc,item.at))
  // 外音分类：每个外音按它在旋律里的走法归类（过渡/邻音/先现/倚音/半音装饰）。
  const nx=events[i+1]||null
  let nextPcs=null
  if(nx){
   const np=parseChord(String(nx.chord||'').replaceAll('♯','#').replaceAll('♭','b'))
   nextPcs=chordToneInfo(nx.chord,Number.isFinite(nx.root)?nx.root:(np?np.root:-1),nx.suffix??(np?np.suffix:''),null).pcs
  }
  const outsideTypes=outsidePcs.map(pc=>{
   const isCh=m=>pcSet.has(((m%12)+12)%12)
   const occ=melodySeq.findIndex(x=>x.t>=item.at-.002&&x.t<item.stop-.002&&((x.m%12)+12)%12===pc)
   let type=null
   if(occ>=0){
    const m=melodySeq[occ].m
    let p=occ-1,q=occ+1
    while(p>=0&&melodySeq[p].m===m)p--
    while(q<melodySeq.length&&melodySeq[q].m===m)q++
    const prevN=p>=0?melodySeq[p]:null,nextN=q<melodySeq.length?melodySeq[q]:null
    if(prevN&&nextN&&isCh(prevN.m)&&isCh(nextN.m)){
     const a=m-prevN.m,b=nextN.m-m
     if((a>0)!==(b>0)&&Math.abs(a)<=2&&Math.abs(b)<=2)type='过渡音'
     else if(prevN.m===nextN.m&&Math.abs(a)<=2)type='邻音'
    }
    if(!type&&nextN&&isCh(nextN.m)&&Math.abs(nextN.m-m)===1)type='倚音'
    if(!type&&isCh(m-1)&&isCh(m+1))type='半音装饰'
   }
   if(!type&&nextPcs&&nextPcs.includes(pc)&&!pcSet.has(pc))type='先现音'
   return type||'装饰外音'
  })
  const keyNow=tonicAt(item.at)
  const degOfPc=pc=>degrees[((pc-keyNow)%12+12)%12]
  const toneDegLabels=tonePcs.map(degOfPc)
  const outsideDegLabels=outsidePcs.map(degOfPc)
  const toneDegText=toneDegLabels.join(' ')
  const toneFixText=toneLabels.join(' ')
  const toneText=toneFixText?toneDegText+' ｜ '+toneFixText:''
  // 和弦构成等式：相邻和弦音的音程叠加（大三 + 小三 = 大三和弦）。
  // 弹到的音出现某音程关系时，等式里对应那段会被点亮（见 chordrail.sync）。
  const ivName=g=>({1:'小二',2:'大二',3:'小三',4:'大三',5:'纯四',6:'三全',7:'纯五',8:'小六',9:'大六',10:'小七',11:'大七'}[g]||g+'半音')
  const formulaSegs=info.pcs.length>=3?info.pcs.slice(0,-1).map((pc,k)=>{
   const g=((info.pcs[k+1]-pc)%12+12)%12
   return {from:pc,to:info.pcs[k+1],label:ivName(g),semitones:g}
  }):[]
  const formula=formulaSegs.length?formulaSegs.map(sg=>sg.label).join(' + ')+' = '+chordTypeShort(suffix):''
  return {...item,typeShort:chordTypeShort(suffix),pcs:info.pcs,toneNames:info.names,toneMidis,outsideMidis,toneLabels,outsideLabels,outsideTypes,
   outsidePcs,toneDisplayLabels:toneLabels,toneDegLabels,outsideDegLabels,toneDegText,toneFixText,toneText,toneBassIndex,tonePcs,formulaSegs,formula}
 })
 const withLinks=withNotes.map((item,i)=>{
  if(!i){const open=chordOpeningInfo(item);return {...item,link:open?{...open,show:true}:null,nextLink:null}}
  return {...item,link:chordConnection(withNotes[i-1],item)}
 })
 // Per-span preview of the transition INTO the next span: theory badge only,
 // the next chord's name stays hidden on purpose. Reuses the link object so the
 // whole-song context (annotateLinks) shows in the preview dialog too.
 annotateLinks(withLinks)
 chordSpans=withLinks.map((item,i)=>({...item,nextLink:i+1<withLinks.length?withLinks[i+1].link:null}))
 chordRail.load(chordSpans)
 // URL 带 ?at= 时直接落到那个和弦（知识点跨曲跳转的落点）。seek 的 max 要等
 // 谱面装载完才会更新，所以延迟重试，直到 max 覆盖目标时间。
 if(typeof document!=='undefined'&&!window.__fretPendingSeek){
  const want=+(new URLSearchParams(location.search).get('at'))||0
  if(want>0){
   window.__fretPendingSeek=want
   let tries=0
   const attempt=()=>{
    if(!window.__fretPendingSeek)return
    const s=document.querySelector('#seek')
    const max=+s?.max||0
    if(s&&(!max||max+.01>=want)){
     window.__fretPendingSeek=0
     s.value=Math.min(want,max||want)
     s.dispatchEvent(new Event('input'))
    }else if(++tries<40)setTimeout(attempt,150)
    else window.__fretPendingSeek=0
   }
   setTimeout(attempt,200)
  }
 }
}
function chordSpanAt(time){
 if(!chordSpans.length)return null
 let lo=0,hi=chordSpans.length
 while(lo+1<hi){const mid=(lo+hi)>>1;if(chordSpans[mid].at<=time)lo=mid;else hi=mid}
 return chordSpans[lo]&&time<chordSpans[lo].stop?chordSpans[lo]:null
}
function findChordSpan(bar,at){
 return chordSpans.find(e=>e.bar===+bar&&Math.abs(e.at-at)<.0025)||null
}
function chordNoteLabel(m,at=t){
 const oct=Math.floor(m/12)-1
 return pcLabel(((m%12)+12)%12,at)+oct
}
function chordToneKeysAt(time){
 const item=chordSpanAt(time)
 return item&&item.toneMidis?item.toneMidis:[]
}
function paintChordTones(item){
 if(typeof document==='undefined'||!ui.chordTones)return
 const link=item?.link
 // 解决发生时，把这次解决真正用到的谱面音暴露给琴键层做持续绿光。
 const resolveMidis=link?.resolved?(link.events||[]).flatMap(e=>[e.pm,e.cm]).filter(Number.isFinite):[]
 window.__fretResolveKeys=resolveMidis
 const key=item?[item.bar,item.at,item.chord,(item.toneDisplayLabels||[]).join(','),(item.toneDegLabels||[]).join(','),(item.outsideLabels||[]).join(','),(item.outsideDegLabels||[]).join(','),link?.badge||'',resolveMidis.join(',')].join('|'):''
 if(key===shownTonesKey)return
 shownTonesKey=key
 const el=ui.chordTones
 const add=(parent,tag,txt,cls)=>{const node=document.createElement(tag);node.textContent=txt;if(cls)node.className=cls;parent.append(node)}
 el.replaceChildren()
 if(!item||!item.pcs?.length){el.hidden=true}
 else{
  el.hidden=false
  add(el,'span','当前 '+item.chord+' 和弦内音','ctLabel')
  const degs=item.toneDegLabels||[],fixes=item.toneDisplayLabels||item.toneLabels||[]
  if(degs.length&&fixes.length){
   const bassAt=Number.isInteger(item.toneBassIndex)?item.toneBassIndex:-1
   add(el,'span','首调','ctSub');degs.forEach((d,i)=>add(el,'b',d,i===bassAt?'ctBass':''))
   add(el,'span','固定调','ctSub');fixes.forEach((f,i)=>add(el,'b',f,i===bassAt?'ctBass':''))
  }else add(el,'i','本小节谱面未出现和弦内音','ctNone')
  const outside=item.outsideLabels||[],outsideDegs=item.outsideDegLabels||[],outsideTypes=item.outsideTypes||[]
  if(outside.length){
   add(el,'span','｜ 其它音（外音）','ctSep')
   if(outsideDegs.length){add(el,'span','首调','ctSub');for(const d of outsideDegs)add(el,'i',d)}
   add(el,'span','固定调','ctSub');for(const f of outside)add(el,'i',f)
   if(outsideTypes.length)for(let w=0;w<outside.length;w++)add(el,'em',outside[w]+'·'+(outsideTypes[w]||'外音'),'ctOut')
  }
  // 解决点：当前和弦是被解决的一方时，把解决过程（含谱面实音）摆出来。
  if(link?.resolved&&(link.events||[]).length){
   add(el,'span','｜ 解决','ctResolveSep')
   for(const m of link.events)add(el,'b',m.text,'ctResolve')
  }
 }
}
// Click-to-explain dialog: card badges ("同根换色"/"借用"/"属→主解决"…) open this
// instead of dumping jargon inline. info is a chordConnection result or kind info.
function openChordInfo(info,opts={}){
 if(typeof document==='undefined'||!info)return
 let dlg=document.getElementById('chordInfo')
 if(!dlg){
  dlg=document.createElement('dialog');dlg.id='chordInfo'
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()})
  document.body.append(dlg)
 }
 const close=document.createElement('button');close.type='button';close.className='ciClose';close.textContent='关闭';close.setAttribute('aria-label','关闭解析')
 close.onclick=()=>dlg.close()
 dlg.replaceChildren()
 const add=(tag,txt,cls)=>{const node=document.createElement(tag);node.textContent=txt;if(cls)node.className=cls;dlg.append(node)}
 if(opts.title)add('span',opts.title,'ciTitle')
 add('strong',info.badge||'和弦解析','ciBadge'+(info.resolved?' resolve':''))
 if(info.degreeLabel)add('strong',info.degreeLabel,'ciDegree')
 if(info.prev&&info.cur)add('span',info.prev+' → '+info.cur,'ciSteps')
 else if(opts.chord)add('span',opts.chord,'ciSteps')
 if(info.typeText)add('span',info.typeText,'ciType')
 for(const m of (info.events||[])){
  const b=document.createElement('b');b.textContent=m.text
  b.className='ciMove'+(m.role?' role-'+({导音:'lead',七音:'seventh',挂四:'sus',挂二:'sus'}[m.role]||'move'):'')
  dlg.append(b)
 }
 // 解决要写清楚：落到本和弦的什么音 + 形成了什么终止，再给全曲位置与情绪。
 if(info.resolveTo)add('span',info.resolveTo,'ciLand')
 if(info.cadence)add('span',info.cadence,'ciCadence')
 if(info.context)add('span',info.context,'ciContext')
 if(info.meaning)add('p',info.meaning,'ciMeaning')
 // 知识点跨曲关联：同一徽章/外音类型出现在哪些歌、哪些小节，点击直达。
 if((info.badge||opts.key)&&opts.related!==false){
  const sec=document.createElement('div');sec.className='ciRelated'
  renderRelated(sec,info,opts)
  dlg.append(sec)
 }
 dlg.append(close)
 if(!dlg.open)dlg.showModal()
}
window.__fretChordInfo=openChordInfo
// 外音类型的乐理解释（卡片外音行与弹窗共用）。
const OUT_EXPLAIN={'过渡音':'夹在两个和弦音之间的级进经过音：弱拍轻带过，不占和声重量，只把线条连顺。',
'邻音':'从和弦音旁跳出去、又折回到同一个和弦音的装饰音：像快速的一瞥。',
'先现音':'本属于下一个和弦，却提前在本小节露面：让和弦衔接更顺滑。',
'倚音':'强拍上先冒出来、再级进落进和弦音的不协和音：紧张一下、随即释放。',
'半音装饰':'紧贴和弦音的半音装饰：给线条加一点色彩与推力。',
'装饰外音':'和弦外的色彩音：不改变和声功能，只丰富旋律线条。'}
window.__fretOutExplain=OUT_EXPLAIN
// 知识点索引：knindex.cjs 用同一条分析管线扫描全部已扒歌曲，产出 knowledge.json。
// 弹窗里据此列出「还有哪些歌/哪些小节用到这个知识点」，点击带 ?at= 一键跳过去。
let knowledge=null
const knowledgeWaiters=[]
function loadKnowledge(cb){
 if(knowledge){if(cb)cb(knowledge);return}
 if(cb)knowledgeWaiters.push(cb)
 if(knowledgeWaiters.fetching)return
 knowledgeWaiters.fetching=true
 fetch('knowledge.json').then(r=>r.ok?r.json():Promise.reject(0)).then(j=>{
  const map={}
  for(const song of j.songs||[])for(const sp of song.spans||[]){
   const entry={id:song.id,name:song.name,bar:sp.bar,at:sp.at,chord:sp.chord}
   if(sp.badge)(map[sp.badge]=map[sp.badge]||[]).push({...entry,key:sp.badge})
   for(const o of sp.outs||[])if(o.type)(map[o.type]=map[o.type]||[]).push({...entry,key:o.type,note:o.deg+' '+o.fix})
  }
  knowledge={...j,map}
 }).catch(()=>{knowledge=null}).finally(()=>{
  knowledgeWaiters.fetching=false
  for(const cb of knowledgeWaiters.splice(0))cb(knowledge)
 })
}
function renderRelated(sec,info,opts){
 const key=opts.key||info.badge
 if(!key)return
 const selfId=new URLSearchParams(location.search).get('song')||''
 const selfAt=opts.at||0
 const fill=j=>{
  const list=(j?.map?.[key]||[]).filter(x=>!(x.id===selfId&&Math.abs(x.at-selfAt)<.51))
  sec.replaceChildren()
  const title=document.createElement('span');title.textContent='知识点 · 全曲关联';sec.append(title)
  const note=document.createElement('span');note.className='ciRelNote'
  if(!j){note.textContent='索引加载中…'}
  else if(!list.length){note.textContent='全库 34 首里只有当前这首用到「'+key+'」——它就是这首曲子的特色知识点。'}
  else{
   note.textContent=list.length+' 处用到「'+key+'」：'
   for(const x of list.slice(0,12)){
    const b=document.createElement('button');b.type='button';b.className='ciRelJump'
    b.textContent=(x.id===selfId?'本曲':x.name||x.id)+' 第 '+x.bar+' 小节 · '+x.chord+(x.note?' · '+x.note:'')
    b.onclick=()=>{const q=new URLSearchParams(location.search);q.set('song',x.id);q.set('at',x.at);location.search=q.toString()}
    sec.append(b)
   }
   if(list.length>12){const more=document.createElement('span');more.className='ciRelNote';more.textContent='…等 '+list.length+' 处';sec.append(more)}
  }
  sec.append(note)
 }
 if(knowledge)fill(knowledge)
 else{
  fill(null)
  loadKnowledge(fill)
 }
}
window.__fretKnowledge=()=>({
 id:new URLSearchParams(location.search).get('song')||'',
 name:(document.querySelector('#song')?.textContent||'').split(' · ')[0].trim(),
 spans:chordSpans.map(s=>({bar:s.bar,at:Math.round(s.at*100)/100,chord:s.chord,degree:s.degree||'',badge:s.link?.badge||null,
  outs:(s.outsidePcs||[]).map((pc,w)=>({deg:s.outsideDegLabels?.[w]||'',fix:s.outsideLabels?.[w]||'',type:s.outsideTypes?.[w]||'装饰外音'}))}))})
function barStrip(page,barWidth,W){
 ui.bars.replaceChildren()
 ui.bars.style.setProperty('--measure-gutter',100*85/W+'%')
 page.forEach((b,i)=>{
  const bar=b.bar,button=document.createElement('button')
  button.style.left=100*(85+i*barWidth)/W+'%'
  button.style.width=100*barWidth/W+'%'
  button.dataset.bar=bar
  const number=document.createElement('small'),name=document.createElement('strong'),degree=document.createElement('span')
  number.textContent='第 '+bar+' 小节'
  name.textContent=b.name
  degree.textContent=b.degree?' · '+b.degree:''
  const rank=document.createElement('em')
  rank.className='numericDegree'
  if(b.degree)rank.textContent=degrees[(b.root-tonicAt(b.at)+12)%12].replace('♭','降')+'级'
  button.append(number,name,degree,rank)
  button.title='第 '+bar+' 小节 · '+b.source+' · '+b.text
  button.onclick=e=>{if(!e.detail)jump(b.at)}
  ui.bars.append(button)
 })
 shownBar=null;markRange()
}
function highlightBar(bar){
 const item=chordRail.sync(t,selectedBars)
 paintChordTones(item)
 if(shownBar===bar)return
 shownBar=bar
 for(const el of ui.bars.children)el.classList.toggle('now',el.dataset.bar===String(bar))
 const b=barMap.get(bar)
 ui.barTheory.textContent='第 '+bar+' 小节　'+b.name+'　'+(b.degree||'')+'　'+b.text+'　·　'+b.source+(b.source==='视频和弦'?'':' 推测')+(analysisMode&&b.degree?'　｜　'+functionHint(b):'')
}
// Debug / regression hooks for the score-side chord highlight.
window.__fretChordFx=()=>fxInfo
window.__fretChordBoxes=()=>[...document.querySelectorAll('.chordBox')].map(g=>({frame:+g.dataset.frame,bar:+g.dataset.bar,chord:g.dataset.chord,hot:g.classList.contains('hot'),dash:g.querySelector('rect')?.getAttribute('stroke-dasharray')}))
window.__fretChordMoments=()=>frames.filter(f=>chordMomentInfo(f)).map(f=>{const m=chordMomentInfo(f);return{bar:f.bar,at:f.at,notes:m.notes,hands:m.hands,both:m.both}})

// ——— 五线谱开关与可拖拽分区 ———
// Staff toggle: compact mode drops the staves and keeps the two note-name rows
// (right hand above, left hand below) adjacent so chord + names fit on one iPad screen.
const staffToggle=document.getElementById('staffToggle')
function paintStaffToggle(){
 if(!staffToggle)return
 const off=document.body.classList.contains('staffOff')
 staffToggle.setAttribute('aria-pressed',String(off))
 staffToggle.textContent=off?'显示五线谱':'隐藏五线谱'
}
if(staffToggle){
 if(localStorage.getItem('hideStaff')==='1')document.body.classList.add('staffOff')
 paintStaffToggle()
 staffToggle.onclick=()=>{
  const off=!document.body.classList.contains('staffOff')
  document.body.classList.toggle('staffOff',off)
  localStorage.setItem('hideStaff',off?'1':'0')
  paintStaffToggle();pageKey=''
  setTimeout(()=>{pageKey='';pianoScore()},0)
 }
}
// Draggable region edges. Sizes are saved globally (all songs) and applied through
// CSS variables, so neighbouring regions reflow automatically.
const layoutState=(()=>{try{return JSON.parse(localStorage.getItem('fretLayout')||'{}')||{}}catch{return{}}})()
const layoutVars={paper:'--h-paper',paperCompact:'--h-paper-compact',scene:'--h-scene',card:'--h-card'}
function applyLayout(){
 for(const [k,v] of Object.entries(layoutVars)){
  if(typeof layoutState[k]==='number'&&layoutState[k]>0)document.documentElement.style.setProperty(v,layoutState[k]+'px')
  else document.documentElement.style.removeProperty(v)
 }
}
function saveLayout(){try{localStorage.setItem('fretLayout',JSON.stringify(layoutState))}catch{}}
function makeSplit(key,label,varName,dir,min,max,alt){
 const h=document.createElement('div')
 h.className='splitHandle';h.dataset.split=key
 h.setAttribute('role','separator');h.setAttribute('aria-orientation','horizontal');h.setAttribute('aria-label',label+'区域大小，拖动调节')
 h.title='拖动调节'+label+'高度，双击恢复默认'
 const read=document.createElement('span');read.className='splitRead';read.setAttribute('aria-live','polite');h.append(read)
 const cfg=()=>{
  const compact=document.body.classList.contains('staffOff')
  if(alt&&compact)return {k:alt.key,varName:alt.varName,label:alt.label,dir:alt.dir,min:alt.min,max:alt.max}
  return {k:key,varName,label,dir,min,max}
 }
 const current=c=>c.k==='card'?document.querySelector('#chordRail button')?.offsetHeight||190:
  c.k==='scene'?ui.scene?.querySelector('canvas')?.offsetHeight||220:ui.paper.offsetHeight
 h.addEventListener('pointerdown',e=>{
  if(e.button&&e.button!==0)return
  e.preventDefault()
  try{h.setPointerCapture(e.pointerId)}catch{}
  const c=cfg(),startY=e.clientY,startV=layoutState[c.k]??current(c)
  const clamp=v=>Math.max(c.min,Math.min(c.max,Math.round(v)))
  h.classList.add('dragging');document.body.classList.add('resizing')
  read.textContent=c.label+' '+clamp(startV)+'px'
  const move=ev=>{
   const v=clamp(startV+(ev.clientY-startY)*c.dir)
   layoutState[c.k]=v
   document.documentElement.style.setProperty(c.varName,v+'px')
   read.textContent=c.label+' '+v+'px'
   if(c.k==='paper'||c.k==='paperCompact')pageKey=''
  }
  const up=()=>{
   h.removeEventListener('pointermove',move);h.removeEventListener('pointerup',up);h.removeEventListener('pointercancel',up)
   h.classList.remove('dragging');document.body.classList.remove('resizing')
   read.textContent='';saveLayout()
   if(c.k==='paper'||c.k==='paperCompact')pageKey=''
  }
  h.addEventListener('pointermove',move);h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up)
 })
 h.addEventListener('dblclick',()=>{
  const c=cfg()
  delete layoutState[c.k]
  document.documentElement.style.removeProperty(c.varName)
  saveLayout()
  if(c.k==='paper'||c.k==='paperCompact')pageKey=''
 })
 return h
}
applyLayout()
if(ui.paper&&ui.paper.parentNode)ui.paper.after(makeSplit('paper','五线谱','--h-paper',1,84,860,{key:'paperCompact',varName:'--h-paper-compact',label:'音名区',dir:1,min:96,max:260}))
if(ui.stage&&ui.stage.parentNode)ui.stage.after(makeSplit('scene','琴键区','--h-scene',1,84,640))
if(ui.lesson&&chordRail.el.parentNode===ui.lesson)chordRail.el.before(makeSplit('card','和弦区','--h-card',-1,142,420))
window.__fretLayout=()=>({...layoutState,staffOff:document.body.classList.contains('staffOff'),paper:ui.paper.offsetHeight,scene:ui.scene?.querySelector('canvas')?.offsetHeight||0,card:document.querySelector('#chordRail button')?.offsetHeight||0})
