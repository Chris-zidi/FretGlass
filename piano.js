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
 const capacity=width<760||classic()&&(!isMoon()||width<1060)?1:2
 const currentBar=frames[index].bar,pageTonic=tonicAt(frames[index].at)
 const start=Math.floor(barMap.get(currentBar).order/capacity)*capacity
 const activeBar=barMap.get(currentBar)
 const screens=classic()&&capacity===1?timedScreens(activeBar,width):null
 const screen=screens?Math.max(0,Math.min(screens.count-1,Math.floor((t-activeBar.at)/screens.span))):0
 const key=[width,start,capacity,pageTonic,screen].join('-')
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
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -56 '+W+' 496" preserveAspectRatio="none" fill="#f2f4ff">'
  const text=(x,y,s,fs=15,col='#ecedf7',font='Microsoft YaHei,sans-serif')=>{svg+='<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+fs+'" font-family="'+font+'" text-anchor="middle">'+s+'</text>'}
  const line=(x,y,b,e,c='#787f96',w=1)=>{svg+='<path d="M'+x+' '+y+'L'+b+' '+e+'" stroke="'+c+'" stroke-width="'+w+'"/>'}
  const headShift=46
  text(39,19-headShift,'1 = '+pcLabel(pageTonic,frames[index].at),15);text(39,44-headShift,'右手音名',15,ink[1])
  if(!rightHandDemo())text(39,415,'左手音名',15,ink[0])
  text(39,111,'右手首调',15,ink[1])
  if(!rightHandDemo())text(39,362,'左手首调',15,ink[0])
  line(8,112-headShift,W-8,112-headShift,'#363d54')
  svg+='<defs><radialGradient id="chordGlowGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff0bd" stop-opacity=".85"/><stop offset="52%" stop-color="#ffcf79" stop-opacity=".3"/><stop offset="100%" stop-color="#ffcf79" stop-opacity="0"/></radialGradient></defs>'
  svg+='<g transform="translate(0 40)">'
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
  locations=classic()?scorePage.flatMap(b=>layoutMeasure(b,barWidth)):rows.map((f,j)=>{
   const bar=page[barMap.get(f.bar).order-start],barLeft=85+(bar.order-start)*barWidth
   if(trackGrid()&&!classic())return barLeft+22+(barWidth-44)*(f.at-bar.at)/(nextGridTime(f.bar)-bar.at)
   return barLeft+(firstFrame+j-bar.first+.5)*(barWidth/bar.frames.length)
  })
  if(isMoon()){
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
   const chordEv=chordSpanAt(f.at),chordPcs=chordEv?.pcs||[]
   const gap=Math.min(j?Math.abs(x-locations[j-1]):Infinity,j+1<rows.length?Math.abs(locations[j+1]-x):Infinity)
   if(!j||rows[j-1].bar!==f.bar){
    accidentals.clear()
    line(barLeft,-32-headShift,barLeft,99,'#333c54');line(barLeft,150,barLeft,rightHandDemo()?190:277)
    text(barLeft+9,-36-headShift,screens?f.bar+' · '+(screen+1)+' / '+screens.count:f.bar,11,'#9ba6c4')
   }
   if(!f.hit.length){
    for(const h of [1,0])text(x,h?170:257,f.ns.some(n=>n.h===h)?'保持':'休止',15,ink[h])
   }
   for(let h of [1,0]){
    const notes=f.hit.filter(n=>n.h===h).sort((a,b)=>a.m-b.m)
    const ys=[]
    for(const [k,n] of notes.entries()){
     const {step,raised,altered,sharpNames,pitch,octave}=staffPitch(n),oct=octave??Math.floor(n.m/12)-1
     const y=staffY(n)
     const numY=classic()&&!h?381+(notes.length-1-2*k)*Math.min(10,17/Math.max(1,notes.length-1)):
      (h?42:461)-40-headShift+(notes.length-1-2*k)*Math.min(13,Math.max(6.5,28/notes.length))
     const size=Math.min(notes.length>3?10.5:notes.length>2?12.5:18,Math.max(10.5,(dx-2)/1.75),Number.isFinite(gap)?Math.max(10,(gap-2.2)/.98):99)
     const pwNum=textW(pitch,size)
     const tone=chordPcs.includes(n.m%12)
     occupied.push({x0:x-pwNum/2-1.5,x1:x+pwNum/2+1.5,y0:numY-size*1.02,y1:numY+size*.3})
     svg+='<g class="fixedPitch'+(tone?' chordTone':'')+'" data-midi="'+n.m+'"'+(tone?' data-chord="'+chordEv.chord+'"':'')+'>'
     if(tone)svg+='<rect class="toneMark" x="'+(x-pwNum/2-2.4).toFixed(1)+'" y="'+(numY-size*.94).toFixed(1)+'" width="'+(pwNum+4.8).toFixed(1)+'" height="'+(size*1.22).toFixed(1)+'" rx="'+(Math.min(4,size*.34)).toFixed(1)+'" fill="#ffd479" fill-opacity=".28" stroke="#ffd479" stroke-opacity=".95" stroke-width="1.15"/>'
     svg+='<title>'+pitch+oct+'</title>'
     text(x,numY,pitch,size,ink[h])
     svg+='</g>'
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
     if(isMoon()&&ui.moonLayer.value==='all'&&notes.some(n=>n.arp)){
      drawStem(notes,false)
      for(const n of notes)if(n.arp)drawStem([{...n,...n.arp,h:n.h}],true)
     }else if(classic()&&notes.some(n=>n.beats!==notes[0].beats)){
      const lower=notes.filter(n=>n.beats===notes[0].beats)
      drawStem(lower,true);drawStem(notes.filter(n=>!lower.includes(n)),false)
     }else drawStem(notes,(hi+lo)/2<(h?170:257))
    // Reserve separate rows above and below the ledger lines.
    const stacked=notes.length>1,colW=dx-2
    // Ascending pitch order: simultaneous notes share the onset x and stack vertically (higher note above) — both hands.
    const stepY=notes.length===2?24:notes.length===3?18:Math.min(16,56/notes.length)
    let degBox=null
    const nf=Math.max(halfF[j-1]?.[h]||0,halfF[j+1]?.[h]||0)
    const dGapCap=Number.isFinite(gap)?(gap-3-nf*18)/(halfF[j][h]||.85):99
    notes.forEach((n,i)=>{
     const tk=tonicAt(n.t),deg=degrees[(n.m-tk+12)%12]
     const register=Math.floor((n.m-60+(tk>6?12-tk:-tk))/12)
     const lowOctave=classic()&&!h&&lo>=292
     const cx=x,cy=(h?71:lowOctave?338:322)+(stacked?((notes.length-1)/2-i)*(lowOctave?14:stepY):0)
     const size=Math.min(lowOctave&&stacked?11:stacked?stepY*.76:18,18,colW/(deg.length===2?1.32:.85),Math.max(9.5,dGapCap))
     const tone=chordPcs.includes(n.m%12)
     svg+='<g class="movableDegree'+(tone?' chordTone':'')+'" data-midi="'+n.m+'" data-hand="'+h+'">'
     if(tone)svg+='<rect class="degreeTone" x="'+(cx-textW(deg,size)/2-1.6).toFixed(1)+'" y="'+(cy-size*.86).toFixed(1)+'" width="'+(textW(deg,size)+3.2).toFixed(1)+'" height="'+(size*1.12).toFixed(1)+'" rx="2.6" fill="#ffd479" fill-opacity=".28" stroke="#ffd479" stroke-opacity=".55" stroke-width=".7"/>'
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
     dyadJobs.push({x,pw,label,h,info,hi:notes[1].m,lo:notes[0].m})
    }
    }
   }
  })
  // Interval pills: right hand stays above the treble staff; left hand sits between the bass staff and its numbers.
  // If a lane is occupied (stacked digits, neighbour labels), step the pill to the next free lane.
  let dyadSvg=''
  for(const job of dyadJobs){
   const {x,pw,label,h,info,hi,lo}=job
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
  rows.forEach((f,j)=>{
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
  // Dynamics: bar-average velocity -> p/pp/mp/mf/f symbols plus crescendo/decrescendo hairpins.
  // Charts without velocity data (classical scores) silently skip the whole block.
  const dynSource=page.flatMap(b=>b.frames).find(f=>f.hit.length)?.hit[0]?.expression||'练习建议'
  const dynOf=v=>v<50?'pp':v<60?'p':v<68?'mp':v<76?'mf':v<84?'f':'ff'
  const dynVals=page.map(b=>{
   const vs=b.frames.flatMap(f=>f.hit).map(n=>n.vel).filter(Number.isFinite)
   return vs.length?vs.reduce((a,c)=>a+c,0)/vs.length:null
  })
  const dynX=i=>85+(page[i].order-start)*barWidth+9+String(page[i].bar).length*3.3
  let dynSvg=''
  page.forEach((b,i)=>{
   const v=dynVals[i]
   if(v==null)return
   const sym=dynOf(v),prev=i?dynVals[i-1]:null
   if(prev!=null&&dynOf(prev)===sym)return
   const w=sym.length*7,x=dynX(i)+4+w/2,y=-82
   dynSvg+='<text class="dynMark" data-bar="'+b.bar+'" data-dyn="'+sym+'" x="'+x.toFixed(1)+'" y="'+y+'" font-size="13" font-style="italic" font-weight="600" font-family="Georgia,serif" fill="#9fd8ff" text-anchor="middle"><title>'+dynSource+' · 小节平均力度 '+Math.round(v)+'</title>'+sym+'</text>'
   occupied.push({x0:x-w/2-1,x1:x+w/2+1,y0:y-13,y1:y+3})
  })
  for(let i=0;i<page.length-1;i++){
   const a=dynVals[i],b=dynVals[i+1]
   if(a==null||b==null)continue
   const d=b-a
   if(Math.abs(d)<4)continue
   const [lx,rx]=d>0?[dynX(i)+20,dynX(i+1)-14]:[dynX(i+1)-14,dynX(i)+20],y=-74,dy=7
   dynSvg+='<g class="hairpin" data-bar="'+page[i].bar+'" data-dir="'+(d>0?'cresc':'decresc')+'"><path d="M'+lx.toFixed(1)+' '+y+'L'+rx.toFixed(1)+' '+(y-dy)+'M'+lx.toFixed(1)+' '+y+'L'+rx.toFixed(1)+' '+(y+dy)+'" stroke="#9fd8ff" stroke-width="1.4" fill="none" opacity=".85"/></g>'
  }
  // Single-bar pages (takes) never show bar-to-bar hairpins, so also compare the
  // two halves of the current bar: a phrase that swells inside one bar gets its wedge.
  if(page.length===1)for(const b of page){
   const half=Math.floor(b.frames.length/2)
   if(half<2)continue
   const mean=fs2=>{const vs=fs2.flatMap(f=>f.hit).map(n=>n.vel).filter(Number.isFinite);return vs.length?vs.reduce((a,c)=>a+c,0)/vs.length:null}
   const a=mean(b.frames.slice(0,half)),c=mean(b.frames.slice(half))
   if(a==null||c==null)continue
   const d=c-a
   if(Math.abs(d)<4)continue
   const barLeft=85+(b.order-start)*barWidth
   const [lx,rx]=d>0?[barLeft+30,barLeft+barWidth-16]:[barLeft+barWidth-16,barLeft+30],y=-74,dy=10
   dynSvg+='<g class="hairpin" data-bar="'+b.bar+'" data-dir="'+(d>0?'cresc':'decresc')+'" data-scope="bar"><path d="M'+lx.toFixed(1)+' '+y+'L'+rx.toFixed(1)+' '+(y-dy)+'M'+lx.toFixed(1)+' '+y+'L'+rx.toFixed(1)+' '+(y+dy)+'" stroke="#9fd8ff" stroke-width="1.4" fill="none" opacity=".85"/></g>'
  }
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
  drawPedals(page,W,barWidth)
  const right=85+page.length*barWidth
  scoreRight=right
  line(right,-32-headShift,right,99,'#536379');line(right,150,right,rightHandDemo()?190:277)
  ui.staff.innerHTML=svg+'<g class="touches" pointer-events="none"/><g class="chordFx" pointer-events="none"></g></g></svg>'
  litNotes='';fxStamp='';fxInfo=null;hotBoxIdx=-1
 }
 highlightBar(frames[index].bar)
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
 const curFrame=frames[index],moment=hj<0?null:chordMomentInfo(curFrame)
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
 const withNotes=events.map(item=>{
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
  // Chord tones keep the chord's own spelling (G♯ chord -> G♯2, not A♭2).
  const spellTone=m=>{const pc=((m%12)+12)%12,i=info.pcs.indexOf(pc);return (i>=0?info.names[i]:pcLabel(pc,item.at))+(Math.floor(m/12)-1)}
  const toneLabels=toneMidis.map(spellTone)
  const outsideLabels=outsideMidis.map(m=>chordNoteLabel(m,item.at))
  const toneSource=toneLabels.length?toneLabels:info.names
  const toneText=toneSource.length?toneSource.slice(0,6).join(' ')+(toneSource.length>6?' +'+(toneSource.length-6):''):''
  return {...item,pcs:info.pcs,toneNames:info.names,toneMidis,outsideMidis,toneLabels,outsideLabels,toneText}
 })
 const withLinks=withNotes.map((item,i)=>i?{...item,link:chordConnection(withNotes[i-1],item)}:{...item,link:null})
 chordSpans=withLinks
 chordRail.load(withLinks)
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
 const key=item?[item.bar,item.at,item.chord,(item.toneLabels||[]).join(','),(item.outsideLabels||[]).join(','),link?.detail||''].join('|'):''
 if(key===shownTonesKey)return
 shownTonesKey=key
 const el=ui.chordTones,linkEl=ui.chordLink
 const add=(parent,tag,txt,cls)=>{const node=document.createElement(tag);node.textContent=txt;if(cls)node.className=cls;parent.append(node)}
 el.replaceChildren()
 if(!item||!item.pcs?.length){el.hidden=true}
 else{
  el.hidden=false
  add(el,'span','当前 '+item.chord+' 和弦内音','ctLabel')
  if(item.toneMidis?.length)for(const name of item.toneLabels||[])add(el,'b',name)
  else for(const name of item.toneNames||[])add(el,'b',name)
  if(item.outsideMidis?.length){
   add(el,'span','｜ 其它音（外音）','ctSep')
   for(const name of item.outsideLabels||[])add(el,'i',name)
  }
 }
 if(linkEl){
  linkEl.replaceChildren()
  if(!item||!item.pcs?.length){linkEl.hidden=true}
  else{
   linkEl.hidden=false
   if(!link){
    add(linkEl,'span','起始和弦','ctLabel');add(linkEl,'span',chordTypeName(item.suffix||''),'ctType')
   }else{
    add(linkEl,'span','连接 '+link.prev+' → '+link.cur,'ctLabel')
    if(link.badge)add(linkEl,'strong',link.badge,'linkBadge'+(link.resolved?' resolve':''))
    if(link.typeText)add(linkEl,'span',link.typeText,'ctType')
    for(const m of (link.moves||[]).slice(0,2))add(linkEl,'b',m.text,'linkMove'+(m.role?' role-'+({导音:'lead',七音:'seventh',挂四:'sus'}[m.role]||'move'):''))
    if(link.commonText)add(linkEl,'i',link.commonText,'linkKeep')
    if(!link.moveText&&!link.commonText)add(linkEl,'i','无共同音','linkKeep')
   }
  }
 }
}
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
  const cue=document.createElement('div'),role=document.createElement('b'),to=document.createElement('em')
  cue.className='listenCue';role.textContent=b.cue.role;to.textContent=b.cue.next
  button.dataset.tone=b.cue.tone
  cue.append(role,document.createTextNode(b.cue.feel),to)
  const rank=document.createElement('em')
  rank.className='numericDegree'
  if(b.degree)rank.textContent=degrees[(b.root-tonicAt(b.at)+12)%12].replace('♭','降')+'级'
  button.append(number,name,degree,rank,cue)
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
