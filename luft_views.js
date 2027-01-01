// Shared song clock. Only the playhead moves every frame.
import luftGuitar from './luft-guitar.json'
import luftPractice from './luft_practice.cjs'
import {mountCoach,coachMode,updateCoach} from './grip_view.js'
import {buildLessons,mountExcursions,excursionFrame,renderExcursion,paintMovement} from './excursion_view.js'
import outsideReview from './luft-outside.json'
const luftLessons=buildLessons(luftPractice,outsideReview)
let luftPane,luftExercise='full',luftPart='actual'
const luftTrack=()=>luftExercise==='partial'?luftPart:luftExercise
const luftAttacks=()=>luftPractice.tracks[luftTrack()]
const luftStrokes=luftPractice.tracks.original
function setLuftExercise(mode,part){
 if(luftRepeat)exitLuftRepeat()
 luftExercise=['full','partial','original'].includes(mode)?mode:'full'
 if(['3','2','actual'].includes(part))luftPart=part
 if(luftAlt()&&luftMode==='guitar'){
  syncLuftSource(null)
  if(luftDemo()&&playing)jump(t)
  else drawLuftView('guitar',t)
 }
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
  if(hit){
   const at=Number(event.target.closest('[data-at]').dataset.at)
   const spot=event.target.closest('.gxTab')
   if(spot){
    const s=Array.from(hit.children).indexOf(spot.parentElement)-1
    const target=luftLessons.entries.find(r=>r.n.t===at&&r.n.s===s)
    if(target)return chooseOutside(target.id)
   }
   jump(at)
  }
 })
 const view={guitar,root,cells,coach:guitar?mountCoach(root,setLuftExercise):null,roll:$('.lvRoll'),zone:$('.lvZone'),top:$('.lvTop').children}
 if(guitar)view.gx=mountExcursions(view,luftLessons,{
  seek:chooseOutside,loop:repeatOutside,hear:previewLuftNote,pinned:()=>luftRepeat?.id,time:()=>t,
  repaint:()=>{view.stamp='';drawLuftView('guitar',t)}
 })
 return view
}
function luftPage(view,first,count){
 const {guitar,roll}=view,bars=luftLive.bars,labels=guitar?['1弦','2弦','3弦','4弦','5弦','6弦']:['底鼓','军鼓','通鼓','踩镲 / 沙锤','吊镲']
 const rows=guitar?view.rows:luftLive.drums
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
  const list=rows.filter(n=>n.t>=bar.at-.0011&&n.t<end-.0011)
  const changes=bar.chordTimes.map(t=>Math.round((t-bar.at)/width))
  for(let k=0;k<12;k++){
   // Snap to the eighth-note grid for notation only. Keep the recording time on every attack.
   const hits=list.filter(n=>Math.max(0,Math.min(11,Math.round((n.t-bar.at)/width)))===k)
   const btn=document.createElement('button')
   btn.type='button';btn.dataset.at=hits.length?Math.min(...hits.map(n=>n.t)):bar.at+k*width
   btn.className='lvSlot'+(k===0?' lvStart':k===6?' lvHalf':'')
   btn.setAttribute('aria-label','第'+bar.bar+'小节 第'+(1+k/2)+'拍')
   const mark=document.createElement('span')
   const change=changes.indexOf(k)
   const label=change>=0&&guitar&&view.track!=='original'?luftPractice.at(bar.chordTimes[change]).name:bar.chords[change]
   mark.textContent=(k===0?bar.bar+'　':'')+(label||'').replaceAll('b','♭').replaceAll('#','♯')
   if(guitar&&view.track==='full'&&hits.length)btn.classList.add('lvStrum')
   if(bar.bar===51||bar.bar===52)btn.classList.toggle('lvHalf',k===4||k===8)
   const beat=document.createElement('span');beat.textContent=k%2?'·':1+k/2
   btn.append(mark,beat)
   for(let i=0;i<labels.length;i++){
    const cell=document.createElement('span')
    for(const hit of hits.filter(n=>(guitar?n.s-1:n.lane)===i)){
     const dot=document.createElement('b')
     dot.textContent=guitar?hit.f:''
     dot.dataset.at=hit.t
     if(hit.outside){dot.classList.add('gxTab');dot.title='手型外音 · 点此看落指'}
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
 const v=luftPane,i=Math.max(0,bars.findLastIndex(b=>b.at<=seconds+.0011)),b=bars[i]
 const track=luftTrack(),guided=guitar&&track!=='original'
 if(guitar&&v.track!==track){
  v.track=track;v.first=-1
  v.rows=luftAttacks().flatMap(g=>g.notes)
  coachMode(v,luftPractice,luftExercise,luftPart)
  v.gx.el.hidden=track!=='actual'
  if(v.gx.path)v.gx.path.replaceChildren()
 }
 const count=stage.clientWidth<720?1:2,first=i-i%count
 if(first!==v.first||count!==v.count){luftPage(v,first,count);v.first=first;v.count=count}
 const width=(bars[i+1]?.at??luftLive.duration)-b.at
 for(const d of v.dots){
  const on=d.at<=seconds+.0005&&seconds<d.until
  if(d.on!==on){d.dot.classList.toggle('lvHit',on);d.on=on}
 }
 const step=Math.max(0,Math.min(11.999,12*(seconds-b.at)/width))
 const shape=luftPractice.at(seconds),chord=shape.chord,tonic=b.bar>=37&&b.bar<=45?10:8
 const groups=luftAttacks(),index=guitar?groups.findLastIndex(g=>g.t<=seconds+.0005):-1
 const group=groups[index],active=group?.e>seconds,preview=groups[index+1]
 const slot=(i-first)*12+Math.min(11,Math.round(step)),target=v.slots[slot]
 if(v.active!==target){v.active?.classList.remove('lvNow');target.classList.add('lvNow');v.active=target}
 v.line.style.left=100*((i-first)*12+.5+step*(i-first===v.size/12-1?11.5/12:1))/v.size+'%'
 const lesson=guitar&&track==='actual'?excursionFrame(v.gx,index,seconds):null
 const stamp=[i,chord,index,active,guitar?'':Math.floor(step),lesson?.stamp].join('/')
 if(v.stamp===stamp)return
 v.stamp=stamp
 const [bar,title,key,hint]=v.top
 bar.textContent='第 '+b.bar+' 小节 · 6/8';title.textContent=chord.replaceAll('b','♭');key.textContent=tonic===10?'1 = B♭':'1 = A♭'
 if(!guitar){
  hint.textContent=b.bar===51||b.bar===52?['第 1 组 · 1 2','第 2 组 · 3 4','第 3 组 · 5 6'][Math.floor(step/4)]:
   step<6?'第 1 组 · 1 2 3':'第 2 组 · 4 5 6'
  return
 }
 const digits=['1','♭2','2','♭3','3','4','♯4','5','♭6','6','♭7','7']
 if(guided){
  const sounding=active?group.notes.filter(n=>seconds<n.e):[]
  updateCoach(v,luftPractice,shape,sounding,track)
  const task=lesson?renderExcursion(v,lesson):null
  const detail=task&&task.entry.group.i===index&&active
  const rest=b.at>=luftStrokes.at(-1).e
  title.dataset.concert='原谱'
  hint.textContent=rest?(track==='actual'?'吉他休止':'原吉他休止 · 可选伴奏'):
   track==='full'?(b.chords.length===1?'第 1、4 拍下扫':'换和弦时下扫'):
   track==='actual'?'原谱音高 · 建议换弦':'原谱节奏 · 建议配音'
  const framePoints=detail?task.plan.points:shape.notes
  const start=Math.max(0,Math.max(...framePoints.map(n=>n.f))-3)
  v.zone.hidden=rest&&track==='actual'
  v.zone.style.left=(100*start/14)+'%'
  for(const {dot,s,f,m} of v.cells){
   if(dot.title)dot.removeAttribute('title')
   const match=n=>n.s===s&&n.f===f
   const played=sounding.find(match),home=shape.notes.find(match)
   const on=detail?task.change.hold.some(match):!task&&home&&shape.hold.some(h=>h.finger===home.finger)
   dot.className=played?'lvPlayed'+(played.outside?' lvOutside':''):home?'lvGhost':''
   if(on)dot.classList.add('lvHold')
   if(detail&&on&&!played)dot.classList.add('lvGhost')
   dot.textContent=dot.className?digits[(m+luftPractice.capo-tonic)%12]:''
  }
  if(lesson)paintMovement(v,task,detail)
  return
 }
 delete title.dataset.concert
 const pos=(group||preview)?.pos??0,next=luftStrokes.slice(index+1).find(g=>g.pos!==pos)
 const finished=!active&&!preview
 hint.textContent=finished?'吉他休止':pos+'–'+(pos+3)+' 品'+(next?'　→　'+next.pos+'–'+(next.pos+3)+' 品':'')
 v.zone.hidden=finished;v.zone.style.left=(100*pos/14)+'%'
 const tones=finished?[]:luftTones(chord)
 for(const {dot,s,f,m} of v.cells){
  const now=active&&group.notes.some(n=>n.s===s&&n.f===f&&seconds<n.e),soon=preview?.notes.some(n=>n.s===s&&n.f===f)
  dot.className=now?'lvPlayed':soon?'lvSoon':tones.includes(m%12)?'lvTone':''
  dot.textContent=dot.className?digits[(m-tonic)%12]:''
 }
}
