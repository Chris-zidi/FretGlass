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
  button.innerHTML='<small></small><strong></strong><span></span><em class="tones"></em><em class="link"></em><i></i>'
  button.onclick=e=>{if(!e.detail&&!button.disabled)activate(+button.dataset.at,+button.dataset.bar)}
  el.append(button)
  return button
 })
 function load(events){
  slots=events
  from=current=-1
 }
 function fill(button,item){
  const [label,name,rank,tones,link]=button.children
  button.disabled=!item
  if(!item){
   delete button.dataset.bar
   delete button.dataset.at
   label.textContent='结束'
   name.textContent='—'
   rank.textContent=button.title=''
   tones.textContent=link.textContent=''
   link.className='link'
   return
  }
  const {bar,at,chord,position,degree,rankText,source,toneText,link:info}=item
  button.dataset.bar=bar
  button.dataset.at=at
  label.textContent=bar+' 小节'+(position?' · '+position:'')
  name.textContent=chord
  name.style.setProperty('--letters',Math.max(1,Array.from(chord).length))
  rank.textContent=rankText
  tones.textContent=toneText||''
  link.textContent=info?.shortText||''
  link.className='link'+(info?.resolved?' resolve':'')
  button.title=[label.textContent,chord,degree,toneText&&'内音 '+toneText,info?.detail&&'连接 '+info.detail,rankText,source,'点按循环','拖选循环多小节'].filter(Boolean).join(' · ')
 }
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
     button.classList.toggle('picked',!!item&&!!range&&item.bar>=range[0]&&item.bar<=range.at(-1))
     if(idx===current)button.setAttribute('aria-current','step')
     else button.removeAttribute('aria-current')
    })
    from=start
   }
  }
  const item=slots[current],fraction=Math.min(1,Math.max(0,(time-item.at)/(item.stop-item.at)))
  buttons[current-from].lastElementChild.style.transform='scaleX('+fraction.toFixed(5)+')'
  return item
 }
 return {el,load,sync}
}
