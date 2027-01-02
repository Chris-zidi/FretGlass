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
  button.innerHTML='<small></small><strong></strong><span class="rank"></span><em class="tones"></em><em class="link"></em><em class="hint"></em><i class="prog"></i>'
  button.onclick=e=>{if(!e.detail&&!button.disabled)activate(+button.dataset.at,+button.dataset.bar)}
  el.append(button)
  return button
 })
 function load(events){
  slots=events
  from=current=-1
 }
 function fill(button,item){
  const [label,name,rank,tones,link,hint]=button.children
  button.disabled=!item
  if(!item){
   delete button.dataset.bar
   delete button.dataset.at
   label.textContent='结束'
   name.textContent='—'
   rank.textContent=button.title=''
   tones.replaceChildren();link.textContent='';hint.textContent=''
   link.className='link';hint.className='hint';hint.hidden=true
   button._toneCells=[]
   button._landPcs=null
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
  }
  // 落点音格：本和弦是被解决的一方时，把解决音真正落到哪些格子上记下来。
  button._landPcs=info?.resolved&&info.events?.length?
   new Set(info.events.map(e=>Number.isFinite(e?.toPc)?((e.toPc%12)+12)%12:-1).filter(x=>x>=0)):null
  // Badges are clickable: tapping opens the theory dialog instead of cramming
  // jargon onto the card. hint previews the NEXT transition (badge only — the
  // next chord's name is deliberately not revealed).
  const showLink=!!info?.show&&!!info?.badge
  link.textContent=showLink?info.badge:''
  link.className='link tap'+(showLink&&info.resolved?' resolve':'')
  link.hidden=!showLink
  if(showLink)link.onclick=e=>{e.stopPropagation();window.__fretChordInfo?.(info,{chord})}
  else link.onclick=null
  const next=item.nextLink
  const showNext=!!next?.show&&!!next?.badge
  hint.textContent=showNext?'接下来 · '+next.badge:''
  hint.className='hint tap'+(showNext&&next.resolved?' resolve':'')
  hint.hidden=!showNext
  if(showNext)hint.onclick=e=>{e.stopPropagation();window.__fretChordInfo?.(next,{chord,title:'下一小节'})}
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
  for(const b of buttons){
   if(!b._toneCells)continue
   const on=b===nowBtn&&lit
   for(const cell of b._toneCells)cell.classList.toggle('lit',!!on&&lit.has(+cell.dataset.pc))
  }
  return item
 }
 return {el,load,sync}
}
