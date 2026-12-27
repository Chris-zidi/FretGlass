// Lilac. The keyboard, staff, falling notes and sampled playback share real attack/release times.
import layersPack from './lilac-layers.json'
const STR={ink:'#7fe6d0',dim:'#9ed9d0',gold:'#ffd375',line:'#8b98ad',soft:'#6c7c95',glow:'#fff0bd'}
let strPack=null,strOpen=false,strKey='',strPage=[],strGeom=null
let strKind='',strGuitarSrc='raw',strRoll=false,strNotesArr=[],strCapCache='',pianoState=null
const strH=340
const strNotes=()=>strNotesArr
const strTips=()=>strPack?.tips||[]
const strDegree=m=>degrees[(m-9+120)%12]
const strBar=()=>Math.max(1,lilacGrid.findLastIndex(x=>x<=t)+1)
function partData(source){
 const notes=source.notes.map(n=>({...n,h:+(n.m>=60)}))
 const bars=lilacGrid.map((at,i)=>{
  const endAt=lilacGrid[i+1]??end
  const active=notes.filter(n=>n.t<endAt&&n.e>at).map(n=>({
   ...n,carry:n.t<at,name:note(n.m),deg:strDegree(n.m),
   x:Math.max(0,n.t-at)/(endAt-at),dur:Math.min(n.e,endAt)-Math.max(at,n.t)
  }))
  return {at,end:endAt,active}
 })
 return {notes,bars,tips:source.tips}
}
function strResetTabs(){
 strOpen=false;strKey='';strPack=null;strGeom=null;strPage=[];pianoState=null
 strKind='';strGuitarSrc='raw';strRoll=false;strNotesArr=[];strCapCache=''
 document.body.classList.remove('strMode')
 ui.stringsPanel.hidden=true;ui.stringsStaff.replaceChildren();ui.staff.hidden=false
 ui.tabPiano.setAttribute('aria-selected','true');ui.tabStrings.setAttribute('aria-selected','false')
 ui.tabGuitar.setAttribute('aria-selected','false')
 ui.layer.options[1].text='谱音对照';ui.stringsDemo.textContent='循环听本段铺底'
 ui.layer.value='mix'
}
function strShow(kind,src){
 if(!ensemble)return
 if(kind==='piano'){
  if(!strOpen)return
  const prev=pianoState
  strResetTabs()
  ui.solo.selectedIndex=prev.solo;setListening(prev.hand)
  if(prev.inC||prev.solo)switchKey(prev.inC)
  else changeLayer()
  return
 }
 if(!strOpen){
  pianoState={solo:ui.solo.selectedIndex,hand:heardHand,inC}
  ui.solo.selectedIndex=0;setListening(null)
  if(inC||pianoState.solo)switchKey(false)
 }
 const isG=kind==='guitar'
 strGuitarSrc=src||(strKind==='guitar'?strGuitarSrc:'raw')
 const raw=isG&&strGuitarSrc==='raw'
 const pack=isG?(raw?layersPack.guitar:layersPack.arrangement):layersPack.strings
 strPack=partData(pack);strNotesArr=strPack.notes
 strKind=kind;strOpen=true;strKey='';strGeom=null;strPage=[]
 document.body.classList.add('strMode')
 ui.staff.hidden=true;ui.stringsPanel.hidden=false
 ui.tabPiano.setAttribute('aria-selected','false')
 ui.tabStrings.setAttribute('aria-selected',String(!isG))
 ui.tabGuitar.setAttribute('aria-selected',String(isG))
 strRoll=isG
 ui.stringsStaff.hidden=isG;ui.partRoll.hidden=!isG
 ui.partSwitch.hidden=isG;ui.partSwitch.textContent='看下落谱'
 ui.partSource.hidden=!isG
 ui.rawGuitar.setAttribute('aria-pressed',String(raw))
 ui.arrangeGuitar.setAttribute('aria-pressed',String(isG&&!raw))
 ui.stringsDemo.textContent='循环听这一段'
 ui.layer.options[1].text='本声部谱音'
 ui.layer.value=isG?(raw?'guitar':'score'):'other'
 strLessons();buildPartKeys()
 // Re-arm even when switching between two synthesized parts.
 if(!playing&&isG&&!strNotesArr.some(n=>n.t<=t+3&&n.e>t)){
  t=(strNotesArr.find(n=>n.t>t)||strNotesArr[0]).t
 }
 changeLayer()
 strCaption(true);strSync(true);strTick()
}

const strDiaStep=[0,0,1,1,2,3,3,4,4,5,5,6];
const strDia=m=>(Math.floor(m/12)-1)*7+strDiaStep[m%12];
const strText=(x,y,s,fs=13,fill=STR.dim,anchor='start',extra='')=>'<text x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" font-size="'+fs+'" fill="'+fill+'" text-anchor="'+anchor+'" font-family="Microsoft YaHei,sans-serif" '+extra+'>'+s+'</text>';
const strGlyph=(x,y,g,fs,fill,extra='')=>'<text x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" font-size="'+fs+'" fill="'+fill+'" text-anchor="middle" font-family="Bravura" '+extra+'>'+g+'</text>';
const strLine=(x1,y1,x2,y2,c=STR.line,w=1,extra='')=>'<path d="M'+x1.toFixed(1)+' '+y1.toFixed(1)+'L'+x2.toFixed(1)+' '+y2.toFixed(1)+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" '+extra+'/>';
const strEstW=(s)=>{let n=0;for(const ch of s)n+=ch.charCodeAt(0)>255?12.4:7.2;return n};
function strWrap(labels,bw){
 const out=[];let cur=''
 for(const s of labels){
  const next=cur?cur+'  '+s:s
  if(cur&&strEstW(next)>bw-12){out.push(cur);cur=s}else cur=next
 }
 if(cur)out.push(cur)
 return out
}
function strStaffPos(m){
 if(m>=60){const y=132-(strDia(m)-30)*4;return{y,staff:'treble'}}
 return{y:264-(strDia(m)-18)*4,staff:'bass'}
}
function strRender(page,cap,W,H,start){
 const L=86,R=W-26,bw=(R-L)/cap
 const bars=page.map((bar,i)=>{
  const b=barMap.get(bar)||{}
  return{bar,x0:L+i*bw,x1:L+(i+1)*bw,at:b.at??0,name:b.name||'—',degree:b.degree||''}
 })
 // bar edges need real times when the barMap ordering differs from string order
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" fill="#f2f4ff">'
 svg+='<defs><linearGradient id="strFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fe7d0" stop-opacity=".14"/><stop offset="1" stop-color="#6fe7d0" stop-opacity=".02"/></linearGradient></defs>'
 svg+=strText(24,27,'弦乐铺底 · 长音估计',14,STR.ink,'start','font-weight="600"')
 svg+=strText(W-24,27,'1 = '+flat[tonic()]+'　音名 · 首调',13,STR.dim,'end')
 // staves
 const treb=[100,108,116,124,132],bass=[232,240,248,256,264]
 for(const y of treb)svg+=strLine(L-8,y,R+8,y,STR.line,1)
 for(const y of bass)svg+=strLine(L-8,y,R+8,y,STR.line,1)
 svg+=strGlyph(52,124,'\ue050',46,'#eef6ff')
 svg+=strGlyph(52,240,'\ue062',40,'#eef6ff')
 svg+=strLine(L,92,L,268,'#c8d3e6',1.6)
 svg+=strLine(R,92,R,268,'#c8d3e6',1.6)
 bars.forEach((b,i)=>{
  if(i){svg+=strLine(b.x0,92,b.x0,268,'#5d6b85',1)}
  svg+=strText(b.x0+8,55,b.name,19,STR.gold,'start','font-weight="600"')
  if(b.degree)svg+=strText(b.x0+10+strEstW(b.name)*1.65+12,55,b.degree,12,STR.dim)
  const data=strPack.bars[b.bar-1]
  svg+='<rect id="strHot'+i+'" x="'+(b.x0+1.5).toFixed(1)+'" y="64" width="'+(bw-3).toFixed(1)+'" height="208" rx="8" fill="url(#strFade)" opacity="0"/>'
  const notes=(data?.active||[]).map(a=>({...a,...strStaffPos(a.m)}))
  const trebleNotes=notes.filter(n=>n.staff==='treble'),bassNotes=notes.filter(n=>n.staff==='bass')
  // noteheads
  for(const n of notes){
   const x=b.x0+22+(bw-44)*Math.max(0,Math.min(1,n.x))
   const y=n.y
   if(n.staff==='treble'){
    if(y<100)for(let z=92;z>=y-1;z-=8)svg+=strLine(x-10,z,x+10,z,'#aeb9cc',1.1)
    if(y>132)for(let z=140;z<=y+1;z+=8)svg+=strLine(x-10,z,x+10,z,'#aeb9cc',1.1)
   }else{
    if(y<232)for(let z=224;z>=y-1;z-=8)svg+=strLine(x-10,z,x+10,z,'#aeb9cc',1.1)
    if(y>264)for(let z=272;z<=y+1;z+=8)svg+=strLine(x-10,z,x+10,z,'#aeb9cc',1.1)
   }
   if(n.name.includes('♯'))svg+=strGlyph(x-17,y,'\ue262',24,STR.ink)
   const glyph=n.dur>=1.2?'\ue0a2':n.dur>=0.55?'\ue0a3':'\ue0a4'
   svg+=strGlyph(x,y,glyph,32,STR.ink,'fill-opacity="'+(n.carry?0.62:1)+'" data-midi="'+n.m+'"')
  }
  // note names + degrees above treble / below bass, wrapped into up to two rows
  for(const [list,ys] of [[trebleNotes,[78,91]],[bassNotes,[285,299]]]){
   if(!list.length)continue
   const labels=list.map(n=>n.name+'·'+n.deg)
   const rows=strWrap(labels,bw)
   rows.slice(0,2).forEach((s,k)=>{
    const fs=rows.length>1?12:13
    const y=rows.length>1?ys[k]:ys[0]
    svg+=strText((b.x0+b.x1)/2,y,s,fs,k===0?STR.dim:'#86b7af','middle')
   })
  }
  if(!notes.length)svg+=strText((b.x0+b.x1)/2,286,'弦乐休止',12,STR.soft,'middle')
  svg+=strText((b.x0+b.x1)/2,320,'第 '+b.bar+' 小节',11,STR.soft,'middle')
 })
 // playhead + current-bar tip
 svg+=strLine(0,66,0,318,STR.glow,2,'id="strPlay" opacity="0"')
 svg+='</svg>'
 ui.stringsStaff.innerHTML=svg
 strGeom={W,H,bars,bw,start,svg:ui.stringsStaff.querySelector('svg')}
}
function strSync(force){
 if(!strOpen||!strPack||!ensemble||!frames.length||strRoll)return
 const pw=ui.stringsStaff.clientWidth||900,ph=ui.stringsStaff.clientHeight||520
 const W=Math.max(pw<760?420:820,Math.round(pw*strH/ph))
 const cap=pw<760?1:2
 const cur=strBar()
 const order=barMap.get(cur)?.order??0
 const start=Math.floor(order/cap)*cap
 const page=barOrder.slice(start,start+cap).map(b=>b.bar)
 const key=[pw,ph,start,cap].join('-')
 if(force||key!==strKey||!strGeom){strKey=key;strPage=page;strRender(page,cap,W,strH,start)}
 strPlaySync()
}
function strPlaySync(){
 if(!strGeom||!strOpen)return
 const svg=strGeom.svg
 if(!svg)return
 const cur=strBar()
 const i=strGeom.bars.findIndex(b=>b.bar===cur)
 const line=svg.querySelector('#strPlay')
 for(let k=0;k<strGeom.bars.length;k++){
  const r=svg.querySelector('#strHot'+k);if(r)r.setAttribute('opacity',k===i?'1':'0')
 }
 if(i<0){if(line)line.setAttribute('opacity','0');return}
 const b=strGeom.bars[i],data=strPack.bars[b.bar-1]
 const span=Math.max(0.05,(data?.end??b.at+2)-(data?.at??b.at))
 const frac=Math.max(0,Math.min(1,(t-(data?.at??b.at))/span))
 const x=b.x0+22+(strGeom.bw-44)*frac
 if(line){line.setAttribute('transform','translate('+x.toFixed(1)+' 0)');line.setAttribute('opacity','1')}

}
function strClick(e){
 if(!strOpen||strRoll||!strGeom||!ensemble)return
 const svg=strGeom.svg;if(!svg)return
 const rect=svg.getBoundingClientRect()
 if(e.clientY<rect.top||e.clientY>rect.bottom)return
 const x=(e.clientX-rect.left)*strGeom.W/rect.width
 const b=strGeom.bars.find(bb=>x>=bb.x0-2&&x<=bb.x1+2)
 if(!b)return
 const data=strPack.bars[b.bar-1]
 const frac=Math.max(0,Math.min(1,(x-(b.x0+22))/(strGeom.bw-44)))
 const at=data?data.at+frac*(data.end-data.at):barMap.get(b.bar)?.at
 if(at!=null)jump(Math.max(frames[0].at,Math.min(dur(),at)))
}
const dur=()=>typeof end==='number'?end:1e9
// Build white and black keys just once per part. Reuse the centres for the roll.
let partKeys=[],partLit='',rollStamp=''
const partSpan=4
function buildPartKeys(){
 const midi=strNotesArr.map(n=>n.m)
 const lo=12*Math.floor((Math.min(...midi)-1)/12),hi=Math.max(lo+35,12*Math.ceil((Math.max(...midi)+1)/12)-1)
 const whites=(hi-lo+1)*7/12
 let i=0
 partKeys=[];partLit='';rollStamp=''
 for(let m=lo;m<=hi;m++){
  const black=[1,3,6,8,10].includes(m%12),x=(i+(black?0:.5))/whites,w=(black?.61:1)/whites
  const el=document.createElement('div')
  el.className=black?'ebony':'ivory';el.dataset.midi=m
  el.style.left=(x-w/2)*100+'%';el.style.width=w*100+'%'
  el.title=note(m)+' · '+strDegree(m)
  el.innerHTML='<span>'+strDegree(m)+'</span>'+(m%12===0?'<small>'+note(m)+'</small>':'')
  partKeys.push({m,x,w,el})
  if(!black)i++
 }
 ui.partKeys.replaceChildren(...partKeys.map(k=>k.el))
 ui.partKeys.classList.toggle('plucked',strKind==='guitar')
}
function strLessons(){
 ui.partLessons.replaceChildren(...strTips().map(tp=>{
  const b=document.createElement('button')
  b.textContent=Math.floor(tp.t/60)+':'+String(Math.floor(tp.t%60)).padStart(2,'0')+'　'+tp.title
  b.onclick=()=>{resetLoop();jump(tp.t);if(!playing)ui.play.click()}
  return b
 }))
}
function strCaption(force=false){
 if(!strOpen)return
 const bar=strBar(),cur=barMap.get(bar),tips=strTips(),i=tips.findIndex(x=>t>=x.t&&t<x.e)
 const active=strNotesArr.filter(n=>t>=n.t&&t<n.e).map(n=>n.m).sort((a,b)=>b-a)
 const key=[bar,ui.layer.value,i,...active].join('/')
 if(!force&&strCapCache===key)return
 strCapCache=key
 const strings=strKind==='strings',raw=!strings&&strGuitarSrc==='raw'
 ui.partName.textContent=strings?'弦乐铺底 · 估计':raw?'吉他 · 原轨候选':'吉他 · 编配示范'
 ui.partBar.textContent='第 '+bar+' 小节　'+(cur?.name||'')+'　1 = A'
 ui.partNow.textContent=(i>=0?tips[i].title+'　':'')+(active.map(m=>note(m)+' · '+strDegree(m)).join('　')||'休止')
 ui.partHint.textContent=(strings?'长音估计，分轨含残响。':raw?'仅 3 处弱共鸣，未确认节奏吉他。':'节奏编配示范，非原曲实录。')+(tips[i]?.hint||'点时间听辨，或用「下一音」定位。')
 Array.from(ui.partLessons.children).forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)))
 const lit=active.join(',')
 if(lit!==partLit){
  for(const k of partKeys)k.el.classList.toggle('pressed',active.includes(k.m))
  partLit=lit
 }
}
function strRollDraw(){
 const cv=ui.partRoll,g=cv.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1)
 const W=cv.clientWidth,H=cv.clientHeight
 if(!W||!H)return
 const stamp=[t,W,H,dpr].join(':')
 if(rollStamp===stamp)return
 rollStamp=stamp
 if(cv.width!==(W*dpr|0)||cv.height!==(H*dpr|0)){cv.width=W*dpr;cv.height=H*dpr}
 g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H)
 const y=at=>H-(at-t)*H/partSpan
 g.font='12px Microsoft YaHei'
 for(const k of partKeys)if(k.m%12===0){
  g.fillStyle='#243647';g.fillRect((k.x-k.w/2)*W,0,1,H)
 }
 for(const b of barOrder){
  if(b.at<t||b.at>t+partSpan)continue
  g.fillStyle='#354655';g.fillRect(0,y(b.at),W,1)
  g.fillStyle='#9ab0bc';g.fillText(b.bar+'   '+b.name,10,Math.max(13,y(b.at)-5))
 }
 for(const n of strNotesArr){
  if(n.e<=t||n.t>t+partSpan)continue
  const k=partKeys[n.m-partKeys[0].m],w=Math.max(6,k.w*W*.75)
  const top=Math.max(0,y(n.e)),bottom=Math.min(H,y(n.t)),h=Math.max(4,bottom-top)
  g.fillStyle=strKind==='guitar'?STR.gold:STR.ink;g.globalAlpha=n.t<=t?1:.64
  g.beginPath();g.roundRect(k.x*W-w/2,top,w,h,Math.min(5,h/2));g.fill();g.globalAlpha=1
  if(h>=19&&w>=16){g.fillStyle='#081d25';g.textAlign='center';g.fillText(strDegree(n.m),k.x*W,bottom-5);g.textAlign='left'}
 }
}
function strTick(){
 if(!strOpen||!ensemble)return
 strCaption()
 if(strRoll)strRollDraw()
 else strSync()
}
function loopPart(){
 const tips=strTips()
 const tip=tips.find(x=>t>=x.t&&t<x.e)||tips.find(x=>x.t>=t)||tips[0]
 if(!tip)return
 resetLoop();A=tip.t;B=tip.e
 ui.a.textContent='A '+A.toFixed(2);ui.b.textContent='B '+B.toFixed(2)
 jump(A);if(!playing)ui.play.click()
}
ui.tabPiano.onclick=()=>strShow('piano')
ui.tabStrings.onclick=()=>strShow('strings')
ui.tabGuitar.onclick=()=>strShow('guitar')
ui.partSwitch.onclick=()=>{
 strRoll=!strRoll
 ui.stringsStaff.hidden=strRoll;ui.partRoll.hidden=!strRoll
 ui.partSwitch.textContent=strRoll?'看五线谱':'看下落谱'
 if(!strRoll)strSync(true)
}
ui.nextPart.onclick=()=>jump((strNotesArr.find(x=>x.t>t+.001)||strNotesArr[0]).t)
ui.rawGuitar.onclick=()=>strShow('guitar','raw')
ui.arrangeGuitar.onclick=()=>strShow('guitar','arrange')
ui.partRoll.onclick=e=>{
 const r=ui.partRoll.getBoundingClientRect()
 jump(Math.min(end,t+(r.bottom-e.clientY)/r.height*partSpan))
}
ui.stringsPanel.onclick=e=>{e.stopPropagation();if(!strRoll&&ui.stringsStaff.contains(e.target))strClick(e)}
window.__fretStrings=()=>({open:strOpen,kind:strKind,loaded:!!strPack,page:strPage.slice(),notes:strNotesArr.length,active:strPack?.bars.reduce((n,b)=>n+b.active.length,0),sounding:strNotesArr.filter(n=>n.t<=t&&t<n.e).map(n=>n.m),tip:ui.partHint.textContent})
