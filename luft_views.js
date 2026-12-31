// Shared song clock. Only the playhead moves every frame.
import luftGuitar from './luft-guitar.json'
let luftPane
const luftStrokes=[]
for(const n of luftGuitar.notes){
 if(luftStrokes.at(-1)?.t!==n.t)luftStrokes.push({t:n.t,e:n.e,notes:[]})
 luftStrokes.at(-1).notes.push(n)
}
for(const [i,g] of luftStrokes.entries()){
 const frets=g.notes.map(n=>n.f).filter(Boolean)
 const lo=Math.max(0,Math.max(3,...frets)-3),hi=Math.min(9,...frets)
 g.pos=Math.max(lo,Math.min(hi,luftStrokes[i-1]?.pos??hi))
}
function luftTones(name){
 const chord=parseChord(name)
 if(!chord)return []
 const {root,suffix:s}=chord
 const minor=/^m(?!aj)|dim|ø/.test(s),dim=/dim|[b♭]5|ø/.test(s)
 const steps=[0,s.includes('sus4')?5:s.includes('sus2')?2:minor?3:4,dim?6:7]
 if(s==='dim7')steps.push(9)
 else if(/maj7|maj9/.test(s))steps.push(11)
 else if(/7|^m?9/.test(s))steps.push(10)
 if(s.includes('9'))steps.push(2)
 return steps.map(v=>(v+root)%12)
}
function mountLuft(guitar){
 const stage=ui.luftStage,root=document.createElement('div')
 root.className='lv '+(guitar?'lvGuitar':'lvDrums')
 const legend=guitar?'实弹估计 · 虚线预告 · 青圈和弦音 · 指法建议':'点大小表示识别强度 · 金色为当前击点'
 root.innerHTML='<div class="lvTop"><b></b><strong></strong><span></span><em></em></div>'+
  (guitar?'<div class="lvNeck"><div class="lvZone"></div></div>':'')+
  '<div class="lvRoll"></div><div class="lvLegend">'+legend+'　·　点谱跳转</div>'
 stage.replaceChildren(root)
 const $=q=>root.querySelector(q),cells=[]
 if(guitar){
  const neck=$('.lvNeck')
  for(let s=0;s<=6;s++)for(let f=-1;f<=12;f++){
   const el=document.createElement('span')
   if(s&&f>=0){
    const dot=document.createElement('b')
    el.append(dot)
    cells.push({dot,s,f,m:luftGuitar.tuning[s-1]+f})
   }else el.textContent=s?s+'弦':f<0?'品':f
   neck.append(el)
  }
 }
 root.addEventListener('click',event=>{
  const hit=event.target.closest('button[data-at]')
  if(hit)jump(Number(event.target.closest('[data-at]').dataset.at))
 })
 return {guitar,root,cells,roll:$('.lvRoll'),zone:$('.lvZone'),top:$('.lvTop').children}
}
function luftPage(view,first,count){
 const {guitar,roll}=view,bars=luftLive.bars,labels=guitar?['1弦','2弦','3弦','4弦','5弦','6弦']:['底鼓','军鼓','通鼓','踩镲 / 沙锤','吊镲']
 const rows=guitar?luftGuitar.notes:luftLive.drums
 const pieces=bars.slice(first,first+count),size=pieces.length*12
 view.dots=[]
 const strip=document.createElement('div')
 strip.className='lvStrip'
 strip.style.setProperty('--slots',size)
 const names=document.createElement('div')
 names.className='lvNames'
 for(const text of [guitar?'TAB':'6/8','拍',...labels]){
  const label=document.createElement('span');label.textContent=text;names.append(label)
 }
 for(const [j,bar] of pieces.entries()){
  const end=bars[first+j+1]?.at??luftLive.duration,width=(end-bar.at)/12
  const list=rows.filter(n=>n.t>=bar.at-.004&&n.t<end-.004)
  const changes=bar.chordTimes.map(t=>Math.round(12*(t-bar.at)/(180/93)))
  for(let k=0;k<12;k++){
   // Snap to the eighth-note grid for notation only. Keep the recording time on every attack.
   const hits=list.filter(n=>Math.max(0,Math.min(11,Math.round((n.t-bar.at)/width)))===k)
   const btn=document.createElement('button')
   btn.type='button';btn.dataset.at=hits.length?Math.min(...hits.map(n=>n.t)):bar.at+k*width
   btn.className='lvSlot'+(k===0?' lvStart':k===6?' lvHalf':'')
   btn.setAttribute('aria-label','第'+bar.bar+'小节 第'+(1+k/2)+'拍')
   const mark=document.createElement('span')
   const change=changes.indexOf(k)
   mark.textContent=(k===0?bar.bar+'　':'')+(bar.chords[change]||'').replaceAll('b','♭')
   if(bar.bar===51||bar.bar===52)btn.classList.toggle('lvHalf',k===4||k===8)
   const beat=document.createElement('span');beat.textContent=k%2?'·':1+k/2
   btn.append(mark,beat)
   for(let i=0;i<labels.length;i++){
    const cell=document.createElement('span')
    for(const hit of hits.filter(n=>(guitar?n.s-1:n.lane)===i)){
     const dot=document.createElement('b')
     dot.textContent=guitar?hit.f:''
     dot.dataset.at=hit.t
     if(!guitar)dot.style.setProperty('--size',Math.min(18,7+hit.vel/12)+'px')
     cell.append(dot)
     view.dots.push({dot,at:hit.t,until:guitar?hit.e:hit.t+.074})
    }
    if(cell.childElementCount>1)cell.className='lvDouble'
    btn.append(cell)
   }
   strip.append(btn)
  }
 }
 const line=document.createElement('i')
 line.className='lvCursor';strip.append(line);roll.replaceChildren(names,strip)
 view.line=line;view.slots=strip.children;view.size=size;view.active=null;view.stamp=''
}
function drawLuftView(mode,seconds){
 const guitar=mode==='guitar',stage=ui.luftStage,bars=luftLive.bars
 if(!bars.length)return
 if(luftPane?.guitar!==guitar||luftPane.root.parentNode!==stage)luftPane=mountLuft(guitar)
 const v=luftPane,i=Math.max(0,bars.findLastIndex(b=>b.at<=seconds+.0005)),b=bars[i]
 const count=stage.clientWidth<720?1:2,first=i-i%count
 if(first!==v.first||count!==v.count){luftPage(v,first,count);v.first=first;v.count=count}
 const width=(bars[i+1]?.at??luftLive.duration)-b.at
 for(const d of v.dots){
  const on=d.at<=seconds+.0005&&seconds<d.until
  if(d.on!==on){d.dot.classList.toggle('lvHit',on);d.on=on}
 }
 const step=Math.max(0,Math.min(11.999,12*(seconds-b.at)/width))
 const chord=b.chords[Math.max(0,b.chordTimes.findLastIndex(t=>t<=seconds))],tonic=b.bar>=37&&b.bar<=45?10:8
 const index=guitar?luftStrokes.findLastIndex(g=>g.t<=seconds+.0005):-1
 const group=luftStrokes[index],active=group?.e>seconds,preview=luftStrokes[index+1]
 const slot=(i-first)*12+Math.min(11,Math.round(step)),target=v.slots[slot]
 if(v.active!==target){v.active?.classList.remove('lvNow');target.classList.add('lvNow');v.active=target}
 v.line.style.left=100*((i-first)*12+.5+step*(i-first===v.size/12-1?11.5/12:1))/v.size+'%'
 const stamp=[i,chord,index,active,guitar?'':Math.floor(step)].join('/')
 if(v.stamp===stamp)return
 v.stamp=stamp
 const [bar,title,key,hint]=v.top
 bar.textContent='第 '+b.bar+' 小节 · 6/8';title.textContent=chord.replaceAll('b','♭');key.textContent=tonic===10?'1 = B♭':'1 = A♭'
 if(!guitar){
  hint.textContent=b.bar===51||b.bar===52?['第 1 组 · 1 2','第 2 组 · 3 4','第 3 组 · 5 6'][Math.floor(step/4)]:
   step<6?'第 1 组 · 1 2 3':'第 2 组 · 4 5 6'
  return
 }
 const pos=(group||preview)?.pos??0,next=luftStrokes.slice(index+1).find(g=>g.pos!==pos)
 const finished=!active&&!preview
 hint.textContent=finished?'吉他休止':pos+'–'+(pos+3)+' 品'+(next?'　→　'+next.pos+'–'+(next.pos+3)+' 品':'')
 v.zone.hidden=finished;v.zone.style.left=(100*pos/14)+'%'
 const tones=finished?[]:luftTones(chord),digits=['1','♭2','2','♭3','3','4','♯4','5','♭6','6','♭7','7']
 for(const {dot,s,f,m} of v.cells){
  const now=active&&group.notes.some(n=>n.s===s&&n.f===f&&seconds<n.e),soon=preview?.notes.some(n=>n.s===s&&n.f===f)
  dot.className=now?'lvPlayed':soon?'lvSoon':tones.includes(m%12)?'lvTone':''
  dot.textContent=dot.className?digits[(m-tonic)%12]:''
 }
}
