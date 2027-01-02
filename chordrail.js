// Four upcoming harmony positions are independent of the number of measures
// that fit on the staff. A sustained chord may cross a bar line, never skip it.
export function railStart(current,length){
 return Math.max(0,Math.min(length-4,Math.floor(current/3)*3))
}

export function createChordRail(before, activate){
 const el=document.createElement('div')
 el.id='chordRail'
 el.setAttribute('role','group')
 el.setAttribute('aria-label','四格和弦，点按循环该和弦，拖选多小节循环')
 before.before(el)
 let slots=[],from=-1,current=-1
 const buttons=Array.from({length:4},()=>{
  const button=document.createElement('button')
  button.type='button'
  // Static markup only. Song names, chord names and note names are always text nodes.
  button.innerHTML='<small></small><strong></strong><span class="rank"></span><em class="tones"></em><em class="form"></em><em class="outs"></em><em class="link"></em><em class="hint"></em><i class="prog"></i>'
  button.onclick=e=>{if(!e.detail&&!button.disabled)activate(+button.dataset.at,+button.dataset.bar)}
  el.append(button)
  return button
 })
 function load(events){
  slots=events
  from=current=-1
 }
 function fill(button,item){
  const [label,name,rank,tones,form,outs,link,hint]=button.children
  button.disabled=!item
  if(!item){
   delete button.dataset.bar
   delete button.dataset.at
   label.textContent='结束'
   name.textContent='—'
   rank.textContent=button.title=''
   tones.replaceChildren();link.textContent='';hint.textContent=''
   link.className='link';hint.className='hint';hint.hidden=true
   form.textContent='';form.hidden=true
   outs.textContent='';outs.hidden=true;outs.onclick=null
   button._toneCells=[]
   button._landPcs=null
   button._formSegs=null
   return
  }
  const {bar,at,chord,position,degree,rankText,source,toneText,toneDegText,toneFixText,toneBassIndex,link:info}=item
  button.dataset.bar=bar
  button.dataset.at=at
  label.textContent=bar+' 小节'+(position?' · '+position:'')
  name.textContent=chord
  name.style.setProperty('--letters',Math.max(1,Array.from(chord).length))
  rank.textContent=[rankText,item.typeShort||''].filter(Boolean).join(' · ')
  tones.replaceChildren()
  const degs=(toneDegText||'').split(/\s+/).filter(Boolean),fixes=(toneFixText||'').split(/\s+/).filter(Boolean)
  if(degs.length&&fixes.length){
   const degNode=document.createElement('span'),fixNode=document.createElement('span')
   degNode.className='deg';fixNode.className='fix'
   const n=Math.max(degs.length,fixes.length)
   const pcs=item.tonePcs||[]
   for(let i=0;i<n;i++){
    const bass=i===toneBassIndex
    const d=document.createElement('b');d.textContent=degs[i]||'';if(bass)d.className='bass';d.dataset.pc=pcs[i]??'';degNode.append(d,' ')
    const f=document.createElement('i');f.textContent=fixes[i]||'';if(bass)f.className='bass';f.dataset.pc=pcs[i]??'';fixNode.append(f,' ')
   }
   tones.style.setProperty('--n',n)
   tones.append(degNode,fixNode)
   button._toneCells=[...tones.querySelectorAll('.deg b,.fix i')]
   // 音程线段行：本小节把和弦成员弹齐时，线段直接接在音名行下面，连接相邻两列。
   // 长短 = 半音数（14px/半音：大三 56px vs 小三 42px，差距一眼可见），颜色按音程类型。
   button._formSegs=null
   const complete=item.tonePcs?.length===item.pcs?.length&&item.pcs.every(pc=>item.tonePcs.includes(pc))
   if(complete&&item.formulaSegs?.length){
    // 音程颜色：小三=青绿、大三=橙金、纯四=蓝、纯五=紫——长度再加颜色，一眼区分。
    const IVC={'小三':'#5fd4c0','大三':'#ffbd6e','纯四':'#7fb2ff','纯五':'#a88cff','大六':'#e88fd0','小七':'#f29ec1','大七':'#f29ec1','大二':'#9fb4cc','小二':'#9fb4cc','纯一':'#9fb4cc'}
    const bars=document.createElement('span');bars.className='bars';bars.style.setProperty('--n',item.pcs.length)
    item.formulaSegs.forEach((sg,k)=>{
     const cell=document.createElement('i');cell.style.gridRow='1';cell.style.gridColumn=(k+1)+' / '+(k+3)
     cell.title=sg.label+'（'+sg.semitones+' 半音）'
     const b=document.createElement('b');b.style.setProperty('--w',sg.semitones);b.style.setProperty('--ivc',IVC[sg.label]||'#5d7891');cell.append(b)
     bars.append(cell)
    })
    tones.append(bars)
    button._formSegs=[...bars.children]
   }
  }
  // 落点音格：本和弦是被解决的一方时，把解决音真正落到哪些格子上记下来。
  button._landPcs=info?.resolved&&info.events?.length?
   new Set(info.events.map(e=>Number.isFinite(e?.toPc)?((e.toPc%12)+12)%12:-1).filter(x=>x>=0)):null
  // 构成等式：逐段元素（文字与内音里的线段一一对应，点亮时一起亮）。
  if(item.formulaSegs?.length){
   form.replaceChildren()
   const texts=[]
   item.formulaSegs.forEach((sg,k)=>{
    if(k)form.append(document.createTextNode(' + '))
    const b=document.createElement('b');b.textContent=sg.label;form.append(b);texts.push(b)
   })
   form.append(document.createTextNode(' = '+(item.typeShort||'')))
   form.hidden=false
   button._formSegs=item.formulaSegs.map((sg,k)=>({bar:button._formSegs?.[k]?.bar||null,text:texts[k]}))
  }else{form.replaceChildren();form.hidden=true;button._formSegs=null}
  // 解决/知识徽章：重要的乐理知识保留在底部小卡上，点击弹完整解析。
  const showLink=!!info?.show&&!!info?.badge
  link.textContent=showLink?info.badge:''
  link.className='link tap'+(showLink&&info.resolved?' resolve':'')
  link.hidden=!showLink
  if(showLink)link.onclick=e=>{e.stopPropagation();window.__fretChordInfo?.(info,{chord,at:+at})}
  else link.onclick=null
  // 和弦外音：散开的小标签，只写音名 + 它是干嘛的，不写首调数字。
  const outPcs=item.outsidePcs||[]
  if(outPcs.length){
   const shortType=tp=>({'过渡音':'路过','邻音':'绕回','先现音':'抢跑','倚音':'倚落','半音装饰':'半音贴','装饰外音':'彩音'}[tp]||'外音')
   outs.replaceChildren()
   item.outsideLabels.forEach((f,w)=>{
    const b=document.createElement('b')
    b.textContent=f+' '+shortType(item.outsideTypes[w]||'装饰外音')
    b.title=f+'：'+(window.__fretOutExplain?.[item.outsideTypes[w]]||'和弦外音')
    outs.append(b)
   })
   outs.hidden=false
   outs.onclick=e=>{e.stopPropagation();window.__fretChordInfo?.({
    badge:'和弦外音解析',resolved:false,cur:chord,degreeLabel:rankText,typeText:'本小节 '+outPcs.length+' 个外音',
    meaning:item.outsideTypes.map((tp,w)=>item.outsideLabels[w]+' —— '+window.__fretOutExplain?.[tp]).join('\n')
   },{chord,at:+at,related:false})}
  }else{outs.replaceChildren();outs.hidden=true;outs.onclick=null}
  const next=item.nextLink
  const showNext=!!next?.tendency
  hint.textContent=showNext?(next.show&&next.badge?'接下来 · '+next.badge:'趋向 · '+next.tendency.short):''
  hint.className='hint tap'+(showNext&&next.resolved?' resolve':'')
  hint.hidden=!showNext
  if(showNext)hint.onclick=e=>{e.stopPropagation();window.__fretChordInfo?.(next.show&&next.badge?next:{
   badge:'和弦进行趋势',degreeLabel:next.degreeLabel,prev:next.prev,cur:next.cur,typeText:next.typeText,resolved:false,
   meaning:next.tendency.text,context:next.context
  },{chord,at:+at,related:false,title:'下一小节'})}
  else hint.onclick=null
  button.title=[label.textContent,chord,degree,toneText&&'内音 '+toneText,showLink&&'点徽章看乐理解析',rankText,source,'点按循环','拖选循环多小节'].filter(Boolean).join(' · ')
 }
 let lastFraction=-1
 function sync(time,range){
  if(!slots.length)return
  if(current<0||time<slots[current].at||time>=slots[current].stop){
   let lo=0,hi=slots.length
   while(lo+1<hi){
    const mid=(lo+hi)>>1
    if(slots[mid].at<=time)lo=mid
    else hi=mid
   }
   if(lo!==current){
    current=lo
    // Keep three transitions in place. The fourth slot is a preview, then
    // becomes the first slot of the next group. Backfill the last page.
    const start=railStart(current,slots.length)
    buttons.forEach((button,i)=>{
     const idx=start+i,item=slots[idx]
     if(start!==from)fill(button,item)
     button.classList.toggle('now',idx===current)
     button.classList.toggle('next',!!item&&idx===current+1)
     button.classList.toggle('past',idx<current)
     button.classList.toggle('resolving',idx===current&&!!item?.link?.resolved)
     button.classList.toggle('picked',!!item&&!!range&&item.bar>=range[0]&&item.bar<=range.at(-1))
     if(idx===current)button.setAttribute('aria-current','step')
     else button.removeAttribute('aria-current')
    })
    from=start
    lastFraction=-1
   }
  }
  const item=slots[current],fraction=Math.min(1,Math.max(0,(time-item.at)/(item.stop-item.at)))
  buttons[current-from].lastElementChild.style.transform='scaleX('+fraction.toFixed(5)+')'
  // 解决的「砰」：进入被解决的和弦那一刻（或循环回到它），落点音格炸开一记白紫闪光。
  const nowBtn=buttons[current-from]
  const lands=item?.link?.resolved&&nowBtn._landPcs?.size?nowBtn._landPcs:null
  if(lands&&(lastFraction<0||fraction<lastFraction)){
   for(const b of buttons){
    if(b!==nowBtn)continue
    for(const cell of b._toneCells||[]){
     const land=lands.has(+cell.dataset.pc)
     cell.classList.toggle('land',land)
     cell.classList.remove('flash')
     if(land){void cell.offsetWidth;cell.classList.add('flash')}
    }
   }
  }
  if(!lands)for(const cell of nowBtn._toneCells||[])cell.classList.remove('land','flash')
  lastFraction=fraction
  // 内音激发：弹到某个内音时，当前和弦卡上对应的那一格冒出亮黄光晕。
  // 只取打击闪光（光晕 >.55），持续常亮的解决光不算；其它卡片一律不亮。
  const struck=window.__fretGlow?.().filter(x=>x.glow>.55)
  const lit=struck&&struck.length?new Set(struck.map(x=>((x.m%12)+12)%12)):null
  // 构成等式联动：弹到的内音之间出现某音程关系，两音在等式里夹住的那几段就点亮（线段+文字）。
  if(nowBtn._formSegs&&item.pcs?.length){
   for(let k=0;k<nowBtn._formSegs.length;k++){
    let hot=false
    if(lit&&lit.size>=2){
     for(let i=0;i<item.pcs.length&&!hot;i++)for(let j=i+1;j<item.pcs.length;j++){
      if(lit.has(item.pcs[i])&&lit.has(item.pcs[j])&&i<=k&&k<j){hot=true;break}
     }
    }
    const seg=nowBtn._formSegs[k]
    if(seg.bar)seg.bar.classList.toggle('hot',hot)
    if(seg.text)seg.text.classList.toggle('hot',hot)
   }
  }
  for(const b of buttons){
   if(!b._toneCells)continue
   const on=b===nowBtn&&lit
   for(const cell of b._toneCells)cell.classList.toggle('lit',!!on&&lit.has(+cell.dataset.pc))
  }
  return item
 }
 return {el,load,sync}
}
