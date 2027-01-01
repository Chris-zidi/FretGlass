// Visual lesson layer for projected, capo-relative guitar notes. No audio clock of its own.
import {diagram} from './grip_view.js'
import {planExcursions,comparePoints} from './grip_excursions.cjs'

const names=['空弦','食指','中指','无名指','小指']
const loc=n=>n.s+'弦'+(n.f?n.f+'品':'空弦')
const key=n=>n.s+'-'+n.f
const contact=(a,b)=>a.s===b.s&&a.f===b.f
const sig=notes=>[6,5,4,3,2,1].map(s=>notes.find(n=>n.s===s)?.f??'x').join('')
const pretty=name=>name.replaceAll('#','♯').replaceAll('b','♭')
const ids=points=>[...new Set(points.map(n=>n.finger))].sort()
function where(points,finger){
 const ns=points.filter(n=>n.finger===finger)
 const a=ns[0],end=a.barTo??ns.at(-1).s
 return a.s===end?loc(a):a.f+'品横按'+a.s+'–'+end+'弦'
}
function actions(change){
 const move=ids(change.move),letGo=ids(change.release).filter(f=>!move.includes(f))
 const put=move.map(f=>names[f]+where(change.move,f)).join('、')
 return {keep:ids(change.hold).map(f=>names[f]).join('、'),put,
  lift:letGo.length?'抬'+letGo.map(f=>names[f]).join('、'):'',same:!move.length&&!letGo.length}
}
function transitionText(change){
 const {lift,put,same}=actions(change)
 return same?'保持原位，右手再拨':[(change.shift?'整手移把':''),lift,put].filter(Boolean).join(' · ')
}

export function buildLessons(practice,review){
 const groups=practice.tracks.actual,plans=planExcursions(practice)
 const data=new Map(review.notes.map(r=>[r.strokeId+'-'+r.m,r]))
 const entries=[]
 const byGroup=groups.map((g,i)=>{
  const shape=practice.at(g.t),plan=plans[i]
  const group={g,i,plan,shape,prev:plans[i-1],next:plans[i+1],after:groups[i+1]&&practice.at(groups[i+1].t)}
  const choices=g.notes.filter(n=>n.outside).map(n=>{
   const evidence=data.get(n.strokeId+'-'+n.m)
   const point=plan.points.find(p=>contact(p,n))
   const row={n,evidence,point,group,id:entries.length}
   entries.push(row)
   return row
  })
  return choices
 })
 return {entries,groups,byGroup}
}

export function mountExcursions(view,lessons,controls){
 const el=document.createElement('section')
 el.className='gx';el.hidden=true
 el.setAttribute('aria-label','手型外音逐音拆解')
 el.innerHTML='<div class="gxTools"><strong>手型外音</strong>'+
  '<div><button data-gx="prev" aria-label="上个手型外音">‹</button><select aria-label="选择手型外音"></select><button data-gx="next" aria-label="下个手型外音">›</button></div>'+
  '<button data-gx="hear" title="仅示范选中的音高，使用钢弦采样">听单音</button><button data-gx="loop">↻ 0.65× 慢练</button>'+
  '<div class="gxMode"><button data-gx="home">从和弦</button><button data-gx="line">连着弹</button></div>'+
  '<span class="gxProof"></span></div>'+
  '<div class="gxPanel"><div class="gxDiagrams">'+[0,1,2].map(()=>'<div class="gxCard"><span></span><div class="gcBox"></div></div>').join('')+'</div>'+
  '<div class="gxText"><div><b>留</b><span></span></div><div><b>按</b><span></span></div><div><b>接</b><span></span></div><small></small></div></div>'
 view.coach.append(el)
 const select=el.querySelector('select')
 for(const {id,group,n,evidence} of lessons.entries){
  const label=(id+1)+'/'+lessons.entries.length+' · 第'+group.shape.bar+'节 · '+loc(n)+(evidence?.status==='supported'?'':' ?')
  select.add(new Option(label,''+id))
 }
 const ui={el,select,controls,lessons,stage:el.querySelector('.gxPanel'),card:[...el.querySelectorAll('.gxCard')],
  lines:[...el.querySelectorAll('.gxText span')],foot:el.querySelector('small'),proof:el.querySelector('.gxProof'),
  buttons:Object.fromEntries([...el.querySelectorAll('button')].map(b=>[b.dataset.gx,b])),
  original:view.coach.querySelector('.gcGuide'),id:0,line:true,active:false}
 el.addEventListener('click',event=>{
  const action=event.target.closest('[data-gx]')?.dataset.gx
  if(!action)return
  if(action==='hear')controls.hear(lessons.entries[ui.id].n)
  else if(action==='home'||action==='line'){
   ui.line=action==='line';controls.repaint()
  }else if(action==='loop')controls.loop(ui.id)
  else controls.seek(ui.id+(action==='next'?1:-1))
 })
 select.addEventListener('change',()=>controls.seek(Number(select.value)))
 return ui
}

function drawBox(card,title,points,held,sounding,focus){
 const box=card.querySelector('.gcBox')
 card.firstChild.textContent=title
 diagram(box,{name:title,frets:sig(points),notes:points},held)
 for(const dot of box.querySelectorAll('[data-point]')){
  const pos=dot.dataset.point
  if(sounding?.some(n=>key(n)===pos))dot.classList.add('gcOn')
  if(focus&&key(focus)===pos)dot.classList.add('gxChosen')
 }
}

// The selected target stays put throughout a short repeat. During ordinary
// playback advance by simultaneous group, not by each of its component notes.
export function excursionFrame(ui,index,seconds){
 const {entries,byGroup}=ui.lessons
 const pin=ui.controls.pinned()
 const selected=entries[ui.id]
 let entry=pin!=null?entries[pin]:null
 const current=byGroup[index]?.[0]
 if(!entry&&current&&seconds<current.group.g.e+.12){
  entry=selected.group===current.group?selected:current
 }
 const next=entries.find(r=>r.group.i>index)
 if(!entry&&next&&next.n.t-seconds<=.45)entry=next
 if(!entry&&current&&seconds<current.group.g.e+.36)entry=current
 const ahead=next??entries.at(-1)
 const target=entry??ahead
 const phase=!entry?'idle':seconds<entry.n.t-.0005?'before':seconds<entry.n.e?'land':'after'
 return {entry,target,phase,pin,stamp:[target.id,phase,ui.line,pin].join(':')}
}

export function renderExcursion(view,frame){
 const ui=view.gx,{entry,target,phase,pin}=frame
 const {buttons,lines}=ui
 const {group,n,point,evidence,id}=target
 const {plan,shape,prev,next,after,g}=group
 ui.id=id
 ui.select.selectedIndex=id
 buttons.prev.disabled=id===0
 buttons.next.disabled=id===ui.lessons.entries.length-1
 buttons.line.setAttribute('aria-pressed',ui.line)
 buttons.home.setAttribute('aria-pressed',!ui.line)
 buttons.loop.setAttribute('aria-pressed',pin!=null)
 buttons.loop.textContent=pin!=null?'结束慢练':'↻ 0.65× 慢练'
 ui.stage.hidden=!entry
 ui.original.hidden=!!entry
 ui.active=!!entry
 ui.el.dataset.phase=phase
 ui.proof.dataset.state=evidence?.status??'review'
 ui.proof.title=entry&&evidence?[n.t.toFixed(3)+' 秒',evidence.reason,...evidence.extra,'附近峰值偏差 '+evidence.cents+' 音分 · 慢放 '+evidence.slowCents+' 音分'].join(' · '):''
 ui.proof.textContent=!entry?(n.t>ui.controls.time()?'下一处 · 第 '+shape.bar+' 小节':'本曲外音已练完'):
  (evidence?.status==='supported'?'支持较强':'待核')+' · '+(evidence?.reason??'暂缺音频证据')
 if(!entry)return
 const base=ui.line&&prev?prev.points:plan.home
 const start=ui.line?plan.enter:plan
 const sameHome=sig(base)===shape.frets&&base.every(p=>shape.notes.some(q=>contact(p,q)&&q.finger===p.finger))
 const before=sameHome?'原手型 '+pretty(shape.name):'上一拨'
 const finish=ui.line?plan.exit:comparePoints(plan.points,plan.home)
 const first=actions(start),last=actions(finish)
 lines[2].previousElementSibling.textContent=ui.line?'接':'回'
 const homeAgain=after&&after.name===shape.name&&sig(next.points)===shape.frets
 const label=!ui.line?'回 '+pretty(shape.name):last.same?'保持再拨':homeAgain?'回 '+pretty(shape.name):after&&after.name!==shape.name?'转 '+pretty(after.name):'接下一拨'
 drawBox(ui.card[0],before,base,start.hold)
 drawBox(ui.card[1],names[point.finger]+' · '+(point.f?loc(n):n.s+'弦'),plan.points,start.hold,g.notes,n)
 drawBox(ui.card[2],label,ui.line&&next?next.points:plan.home,finish.hold)
 const down=first.same?'手型不变，再拨一次':transitionText(start)
 lines[0].textContent=(first.keep?first.keep+'不动':'松开换形，无留指')+'　·　'+pretty(shape.name)+' 手型'
 lines[1].textContent=down
 lines[2].textContent=last.same?'下一拨不回位，保持按法':label+' · '+transitionText(finish)
 const open=point.f===0
 const picked=g.notes.map(m=>m.s).sort((a,b)=>b-a).join('、')+' 弦'
 const cue=group.g.notes[0].strokeId===227?'也可用中指 4 弦 4 品、无名指 5 弦 5 品，省去跳把':
  group.g.notes[0].strokeId===197?'只松 3 弦小指，让食指原来的横按发声':
  group.g.notes[0].strokeId===216&& !ui.line?'松开 2 弦小指，保留食指小横按':
  open?'让 '+n.s+' 弦自然响，其他手指别碰到这根弦':
  plan.shift?'松开原手型，手腕带整手移到新把位':g.notes.length>1?'同一拨一起响，双圈为留指':'双圈留住，其他手指自然放松'
 ui.foot.textContent='拨 '+picked+'　·　'+cue
 return {plan,entry,change:start,finish,phase}
}

// Keep arrows in board coordinates so resizing changes neither the strings nor frets.
// Only the board's ordinary playback loop may turn a note gold.
export function paintMovement(view,task,landed){
 const {gx:ui}=view
 const ns='http://www.w3.org/2000/svg'
 if(!ui.path){
  const svg=document.createElementNS(ns,'svg')
  svg.setAttribute('class','gxPath');svg.setAttribute('aria-hidden','true')
  svg.setAttribute('viewBox','0 0 1400 210')
  svg.setAttribute('preserveAspectRatio','none')
  view.root.querySelector('.lvNeck').append(svg)
  ui.path=svg
 }
 ui.path.replaceChildren()
 if(!task)return
 const {entry,phase,change,plan}=task
 const moves=phase==='after'?task.finish:change
 const point=n=>[150+n.f*100,15+n.s*30]
 const selected=entry.point
 if(landed){
  for(const {dot,s,f} of view.cells){
   const p=plan.points.find(a=>contact(a,{s,f}))
   if(!p)continue
   if(contact(selected,p))dot.classList.add('gxFocus')
   if(dot.classList.contains('lvPlayed'))dot.title=names[p.finger]+' · '+loc(p)
  }
 }
 // Travel of a finger is a guide, not an audible slide.
 if(moves.shift)return
 for(const finger of ids(moves.move)){
  const to=moves.move.find(p=>p.finger===finger)
  const from=moves.release.find(p=>p.finger===finger)
  if(from&&contact(from,to))continue
  if(ids(moves.move).length>=3&&finger!==selected.finger)continue
  const [x,y]=point(to),[a,b]=from?point(from):[x+84,y+8]
  const len=Math.hypot((a-x)*.45,b-y)
  const k=Math.min(.38,15/len)
  const endX=x+(a-x)*k,endY=y+(b-y)*k
  const path=document.createElementNS(ns,'path')
  const cx=(a+x)/2+((a===x)?40:0),cy=(b+y)/2+(y<65?10:-10)
  path.setAttribute('d','M'+(a+(x-a)*k)+' '+(b+(y-b)*k)+' Q'+cx+' '+cy+' '+endX+' '+endY)
  path.setAttribute('class','gxTravel')
  const pulse=document.createElementNS(ns,'path')
  const angle=Math.atan2((endY-cy)*2,endX-cx)*180/Math.PI
  pulse.setAttribute('d','M1 0L-16 -9L-12 0L-16 9Z')
  pulse.setAttribute('transform','translate('+endX+' '+endY+') scale(1 .5) rotate('+angle+')')
  ui.path.append(path,pulse)
 }
}
