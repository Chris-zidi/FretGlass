// The miniature diagrams are conventional chord boxes (bass at the left).
// The main board remains horizontal, 1st string on top, with movable-do dots.
const fingers=['','食指','中指','无名指','小指']
const pretty=s=>s.replaceAll('b','♭').replaceAll('#','♯')
export function diagram(target,shape,held){
 target.replaceChildren()
 if(!shape)return
 const notes=shape.notes
 const base=Math.max(1,Math.max(...notes.map(n=>n.f))-3)
 const box=document.createElementNS('http://www.w3.org/2000/svg','svg')
 box.setAttribute('viewBox','0 0 138 96')
 box.setAttribute('role','img')
 box.setAttribute('aria-label',pretty(shape.name)+' 由六弦到一弦 '+[...shape.frets].join(' '))
 function draw(kind,attrs,text){
  const el=document.createElementNS(box.namespaceURI,kind)
  for(const [k,value] of Object.entries(attrs))el.setAttribute(k,value)
  if(text!=null)el.textContent=text
  box.append(el)
  return el
 }
 const x=s=>22+(6-s)*21,y=f=>18+(f-base+.5)*18
 for(let i=0;i<=4;i++)draw('path',{d:'M22 '+(18+18*i)+'h105',stroke:i?'#547278':'#a7cfca','stroke-width':i?1:2})
 if(base>1)draw('text',{x:7,y:31},base)
 for(let s=6;s>=1;s--){
  draw('path',{d:'M'+x(s)+' 18v72',stroke:'#698489','stroke-width':s/6+.6})
  const n=notes.find(n=>n.s===s)
  if(!n||!n.f)draw('text',{x:x(s),y:13,'data-point':n?s+'-0':''},n?'○':'×')
 }
 for(let finger=1;finger<=4;finger++){
  const ns=notes.filter(n=>n.finger===finger)
  if(ns.length>1||ns[0]?.barTo)draw('path',{d:'M'+x(ns[0].s)+' '+y(ns[0].f)+'H'+x(ns[0].barTo??ns.at(-1).s),stroke:'#548e85','stroke-width':8})
 }
 for(const n of notes.filter(n=>n.f)){
  const cx=x(n.s),cy=y(n.f)
  if(held.some(h=>h.finger===n.finger))draw('circle',{cx,cy,r:9.5,fill:'none',stroke:'#8bffeb','stroke-width':1.3})
  draw('circle',{cx,cy,r:7.4,fill:'#75c6bb','data-point':n.s+'-'+n.f})
  draw('text',{x:cx,y:cy+3.8,class:'gcFinger'},n.finger)
 }
 target.append(box)
}

export function mountCoach(root,select){
 const coach=document.createElement('div')
 coach.className='gc'
 coach.innerHTML='<div class="gcOptions"><div role="group" aria-label="吉他练习模式">'+
  '<button data-practice="full">① 弹唱整扫</button><button data-practice="partial">② 局部拨弦</button><button data-practice="original">③ 原版 TAB</button></div>'+
  '<div class="gcStrings" role="group" aria-label="局部拨弦练法"><button data-strings="3">三根弦</button><button data-strings="2">双音</button><button data-strings="actual">实弹估计</button></div>'+
  '<span class="gcCapo"></span></div>'+
  '<div class="gcGuide"><div class="gcShape"><div><small>当前手型</small><strong></strong><span></span></div><div class="gcBox"></div></div>'+
  '<div class="gcAdvice"><b></b><span></span><small></small></div>'+
  '<div class="gcShape gcNext"><div><small></small><strong></strong><span></span></div><div class="gcBox"></div></div></div>'
 root.prepend(coach)
 coach.addEventListener('click',event=>{
  const btn=event.target.closest('button')
  if(btn?.matches('[data-practice],[data-strings]'))select(btn.dataset.practice||'partial',btn.dataset.strings)
 })
 return coach
}

export function coachMode(view,practice,mode,part){
 const guided=mode!=='original',el=view.coach
 el.querySelector('.gcStrings').hidden=mode!=='partial'
 el.querySelector('.gcGuide').hidden=!guided
 el.querySelector('.gcCapo').textContent=guided?'变调夹 '+practice.capo+' 品 · 从夹子起算 0 品':'标准调弦 · 不夹 · 实际品位'
 for(const b of el.querySelectorAll('.gcOptions button'))b.setAttribute('aria-pressed',b.dataset.practice?b.dataset.practice===mode:b.dataset.strings===part)
 view.root.dataset.practice=mode
 view.shape=null
 view.root.querySelector('.lvLegend').textContent=guided?
  (mode==='full'?'金色为建议扫弦':part==='actual'?'金色为实弹估计 · 金色菱形为手型外音':'金色为减弦练习')+'　·　半透明为完整手型　·　圈中数字为首调　·　小图数字为指法　·　点谱跳转':
  '金色为实弹估计　·　虚线预告　·　青圈和弦音　·　弦品为建议　·　点谱跳转'
}

export function updateCoach(view,practice,shape,sounding,track){
 const el=view.coach,hold=shape.hold
 if(view.shape!==shape){
  view.shape=shape
  const next=practice.changes[practice.changes.indexOf(shape)+1]
  const [now,later]=el.querySelectorAll('.gcShape')
  now.querySelector('strong').textContent=pretty(shape.name)
  now.querySelector('span').textContent=shape.frets
  later.querySelector('small').textContent=next?'接下来 · 第 '+next.bar+' 小节':'收尾'
  later.querySelector('strong').textContent=next?pretty(next.name):'放松'
  later.querySelector('span').textContent=next?.frets??''
  diagram(now.querySelector('.gcBox'),shape,hold)
  diagram(later.querySelector('.gcBox'),next,hold)
  const fixed=hold.map(h=>fingers[h.finger]+' '+(h.strings.length>1?'横按':h.strings[0]+'弦')+h.f+'品')
  const keep=!next?'末和弦 · 让余音消失':shape.frets===next.frets&&shape.fingers===next.fingers?'整个手型保留，右手继续':
   fixed.length?'留住 '+fixed.join('、'):'换手型 · 没有原位留指'
  el.querySelector('.gcAdvice b').textContent=keep
  el.querySelector('.gcAdvice small').textContent=shape.simple?'简化 · '+shape.note:
   shape.note||'小图从 6 弦到 1 弦　× 不弹　○ 空弦　双圈留指'
 }
 const lookup=new Set(sounding.map(n=>n.s+'-'+n.f))
 for(const p of el.querySelectorAll('.gcShape:not(.gcNext) [data-point]'))p.classList.toggle('gcOn',lookup.has(p.dataset.point))
 const line=el.querySelector('.gcAdvice span')
 const str=ns=>ns.map(n=>n.s).sort((a,b)=>b-a).join('、')+' 弦'
 if(track==='full')line.textContent='向下扫 '+str(shape.notes)+' · 跟金色箭头'
 else if(track==='actual')line.textContent=!sounding.length?'等下一次拨弦 · 左手预备':
  '拨 '+str(sounding)+(sounding.some(n=>n.outside)?' · 手型外音需临时换指':' · 照原声节奏')
 else line.textContent='只拨 '+str(shape.notes.slice(-Number(track)))+' · 左手仍按完整手型'
}
