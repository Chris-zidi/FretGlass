// Lilac strings panel: a second grand-staff paper for the 'other' stem (model estimate).
// Data: .local-work/lilac/strings.json built by strings_lilac.py. Tab strip lives in #band.
// Per-part listening (独立声部): strings staff / guitar candidates / arrangement demo,
// data from lilac-layers.json (lilac_layers.py + lilac_guitar.py).
import layersPack from './lilac-layers.json'
const STR={ink:'#7fe6d0',dim:'#9ed9d0',gold:'#ffd375',line:'#8b98ad',soft:'#6c7c95',glow:'#fff0bd'};
let strPack=null,strOpen=false,strLoading=false,strKey='',strW=840,strH=440,strPage=[],strGeom=null,strAuto=false,strCurBar=null;
let strKind='',strGuitarSrc='raw',strRoll=false,strNotesArr=[],strCapCache='';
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
function strResetTabs(){
 if(typeof ui==='undefined'||!ui.tabPiano)return
 strOpen=false;strLoading=false;strKey='';strPack=null;strGeom=null
 strKind='';strGuitarSrc='raw';strRoll=false;strNotesArr=[];strCapCache=''
 ui.stringsPanel.hidden=true;if(ui.stringsStaff)ui.stringsStaff.replaceChildren();ui.staff.hidden=false
 ui.tabPiano.setAttribute('aria-selected','true');ui.tabStrings.setAttribute('aria-selected','false')
 if(ui.tabGuitar)ui.tabGuitar.setAttribute('aria-selected','false')
 if(strAuto){strAuto=false;ui.layer.value='mix'}
}
async function strShow(kind,src){
 if(!ensemble)return
 if(kind==='piano'){
  const was=strOpen;strOpen=false;strKind='';strKey=''
  document.body.classList.remove('strMode')
  ui.stringsPanel.hidden=true;ui.staff.hidden=false
  ui.tabPiano.setAttribute('aria-selected','true');ui.tabStrings.setAttribute('aria-selected','false');ui.tabGuitar.setAttribute('aria-selected','false')
  if(was&&strAuto){strAuto=false;ui.layer.value='mix';changeLayer()}
  return
 }
 const isG=kind==='guitar'
 if(isG){
  strGuitarSrc=src||(strKind==='guitar'?strGuitarSrc:'raw')
  const raw=(strGuitarSrc==='raw'?layersPack.guitar?.notes:layersPack.arrangement?.notes)||[]
  strNotesArr=raw.map(n=>({t:n.t,e:n.e,m:n.m,vel:n.vel??70,h:n.m<60?0:1})).sort((a,b)=>a.t-b.t||a.m-b.m)
  strPack=null;strPage=[];strGeom=null
 }else{
  if(strLoading)return
  if(!strPack){
   try{strLoading=true;const res=await fetch(bandFile('strings.json'));if(!res.ok)throw Error('未找到弦乐数据 strings.json');strPack=await res.json()}
   catch(e){ui.status.textContent='弦乐谱加载失败：'+e.message;return}
   finally{strLoading=false}
   strNotesArr=[]
   for(const b of strPack.bars)for(const n of b.notes){
    const at=b.at+(n.x||0)
    strNotesArr.push({t:at,e:at+(n.dur||b.end-b.at),m:n.m,vel:n.vel??70,h:n.m<60?0:1})
   }
   strNotesArr.sort((a,b)=>a.t-b.t||a.m-b.m)
  }
 }
 strKind=isG?'guitar':'strings';strOpen=true;strKey='';strCurBar=null
 ui.staff.hidden=true;ui.stringsPanel.hidden=false;document.body.classList.add('strMode')
 ui.tabPiano.setAttribute('aria-selected','false')
 ui.tabStrings.setAttribute('aria-selected',isG?'false':'true')
 ui.tabGuitar.setAttribute('aria-selected',isG?'true':'false')
 if(isG){
  strRoll=true
  const want=strGuitarSrc==='raw'?'guitar':'score'
  if(ui.layer.value!==want){strAuto=true;ui.layer.value=want;changeLayer()}
 }else{
  strRoll=false
  if(ui.layer.value==='mix'||ui.layer.value==='score'){strAuto=true;ui.layer.value='other';changeLayer()}
 }
 ui.stringsStaff.hidden=isG||strRoll
 ui.partRoll.style.display=strRoll?'block':'none'
 ui.partSwitch.hidden=isG
 ui.partSwitch.textContent=strRoll?'看五线谱':'看下落谱'
 ui.partSource.hidden=!isG
 ui.rawGuitar.setAttribute('aria-pressed',isG&&strGuitarSrc==='raw'?'true':'false')
 ui.arrangeGuitar.setAttribute('aria-pressed',isG&&strGuitarSrc==='arrange'?'true':'false')
 strLessons();strCaption(true)
 if(!isG)strSync(true)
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
 svg+=strText(24,27,'弦乐铺底 · 模型估计（other 分轨 → Basic Pitch，按小节吸附）',14,STR.ink,'start','font-weight="600"')
 svg+=strText(W-24,27,'1 = '+flat[tonic()]+'　音名 · 首调',13,STR.dim,'end')
 // staves
 const treb=[100,108,116,124,132],bass=[232,240,248,256,264]
 for(const y of treb)svg+=strLine(L-8,y,R+8,y,STR.line,1)
 for(const y of bass)svg+=strLine(L-8,y,R+8,y,STR.line,1)
 svg+=strGlyph(52,124,'\ue050',46,'#eef6ff')
 svg+=strGlyph(52,240,'\ue062',40,'#eef6ff')
 svg+=strLine(L,92,L,268,'#c8d3e6',1.6)
 svg+=strLine(R,92,R,268,'#c8d3e6',1.6)
 svg+=strLine(L,bars[0].x0<L?92:92,L,268,'#c8d3e6',0) // noop guard
 bars.forEach((b,i)=>{
  if(i){svg+=strLine(b.x0,92,b.x0,268,'#5d6b85',1)}
  svg+=strText(b.x0+8,55,b.name,19,STR.gold,'start','font-weight="600"')
  if(b.degree)svg+=strText(b.x0+10+strEstW(b.name)*1.45,55,b.degree,12,STR.dim)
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
 svg+=strText((bars[0].x0+R)/2,352,'',13,STR.dim,'middle','id="strTip"')
 svg+=strText(24,H-14,'模型估计 · 时长≥0.32s 的持续音已去除钢琴串音；连音小节只标一次进入，未起新音的小节为延音',11,STR.soft,'start')
 svg+=strText(W-24,H-14,'点击谱面跳转小节 / 进度',11,STR.soft,'end')
 svg+='</svg>'
 ui.stringsStaff.innerHTML=svg
 strGeom={W,H,bars,bw,start,svg:ui.stringsStaff.querySelector('svg')}
}
function strSync(force){
 if(!strOpen||!strPack||!ensemble||!frames.length||!strGeom&&!force)return
 const pw=ui.paper.clientWidth||900,ph=ui.paper.clientHeight||520
 const W=Math.round(pw*strH/ph)
 const cap=pw<760?1:2
 const cur=frames[Math.max(0,Math.min(frames.length-1,index))]?.bar??1
 const order=barMap.get(cur)?.order??0
 const start=Math.floor(order/cap)*cap
 const page=barOrder.slice(start,start+cap).map(b=>b.bar)
 const key=[pw,ph,start,cap].join('-')
 if(force||key!==strKey||!strGeom){strKey=key;strW=W;strPage=page;strCurBar=null;strRender(page,cap,W,strH,start)}
 strPlaySync()
}
function strPlaySync(){
 if(!strGeom||!strOpen)return
 const svg=strGeom.svg
 if(!svg)return
 const cur=frames[Math.max(0,Math.min(frames.length-1,index))]?.bar??1
 const i=strGeom.bars.findIndex(b=>b.bar===cur)
 const line=svg.querySelector('#strPlay'),tip=svg.querySelector('#strTip')
 for(let k=0;k<strGeom.bars.length;k++){
  const r=svg.querySelector('#strHot'+k);if(r)r.setAttribute('opacity',k===i?'1':'0')
 }
 if(i<0){if(line)line.setAttribute('opacity','0');return}
 const b=strGeom.bars[i],data=strPack.bars[b.bar-1]
 const span=Math.max(0.05,(data?.end??b.at+2)-(data?.at??b.at))
 const frac=Math.max(0,Math.min(1,(t-(data?.at??b.at))/span))
 const x=b.x0+22+(strGeom.bw-44)*frac
 if(line){line.setAttribute('x1',x.toFixed(1));line.setAttribute('x2',x.toFixed(1));line.setAttribute('opacity','1')}
 if(tip&&strCurBar!==b.bar+'-'+strPage[0]){
  strCurBar=b.bar+'-'+strPage[0]
  const tipText=layerLessons.findLast(([first])=>b.bar>=first)?.[1]||''
  tip.textContent='第 '+b.bar+' 小节 · '+data?.active?.length+' 个持续音（估计）· '+tipText
 }
}
function strClick(e){
 if(!strOpen||!strGeom||!ensemble)return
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
// ---- 独立声部听辨：下落谱 canvas + 声部键盘 + 听辨提示（tips 来自 lilac-layers.json）----
const strTips=()=>strKind==='strings'?(layersPack.strings?.tips||[]):strGuitarSrc==='raw'?(layersPack.guitar?.tips||[]):(layersPack.arrangement?.tips||[])
const strNotes=()=>strNotesArr
function strLessons(){
 const tips=strTips()
 ui.partLessons.replaceChildren(...tips.map(tp=>{
  const b=document.createElement('button')
  b.textContent=tp.t.toFixed(0)+'s · '+tp.title
  b.onclick=()=>{jump(tp.t);if(!playing)ui.play.click()}
  return b
 }))
 ui.partHint.textContent=tips.length?'点提示跳到对应位置反复听辨；下落谱点击任意位置可跳转。':''
}
function strCaption(force){
 if(!strOpen)return
 const cur=barMap.get(frames[index]?.bar)
 const nm=cur?.name||ensemble.rows?.[frames[index]?.bar-1]?.name||''
 const tp=strTips().find(x=>t>=x.t&&t<x.e)
 const parts=[
  strKind==='strings'?'弦乐铺底 · 估计':strGuitarSrc==='raw'?'吉他 · 原轨候选':'吉他 · 编配示范',
  frames[index]?'第 '+frames[index].bar+' 小节'+(nm?' · '+nm:''):'',
  tp?tp.title+'：'+tp.hint:''
 ]
 const txt=parts.filter(Boolean).join('　·　')
 if(force||txt!==strCapCache){
  strCapCache=txt
  ui.partName.textContent=parts[0]||''
  ui.partBar.textContent=parts[1]||''
  ui.partNow.textContent=parts[2]||''
 }
}
function strRollDraw(){
 const cv=ui.partRoll,g=cv.getContext('2d'),dpr=devicePixelRatio||1
 const W=cv.clientWidth,H=cv.clientHeight
 if(!W)return
 if(cv.width!==(W*dpr|0)||cv.height!==(H*dpr|0)){cv.width=W*dpr;cv.height=H*dpr}
 g.setTransform(dpr,0,0,dpr,0,0)
 g.clearRect(0,0,W,H)
 const span=9,x0=t-span*.62,px=W/span,lane=H-70
 g.font='11px Microsoft YaHei'
 for(const b of barMap.values()){
  if(b.at==null||b.at<x0||b.at>=x0+span)continue
  const x=(b.at-x0)*px
  g.strokeStyle='#314352';g.beginPath();g.moveTo(x,0);g.lineTo(x,lane);g.stroke()
  g.fillStyle='#6c7c95';g.fillText('第'+b.bar+'小节',x+3,12)
 }
 const ns=strNotesArr
 const lo=Math.max(21,Math.min(...ns.map(n=>n.m))-2),hi=Math.min(108,Math.max(...ns.map(n=>n.m))+2,lo+40)
 const y=m=>lane*(1-(m-lo)/(hi-lo))+6
 const base=strKind==='guitar'?'255,211,117':'127,230,208'
 for(const n of ns){
  if(n.e<x0||n.t>x0+span)continue
  const x=(n.t-x0)*px,w=Math.max(4,(n.e-n.t)*px-1),on=n.t<=t&&t<n.e
  g.fillStyle=on?'rgb('+base+')':'rgba('+base+',.38)'
  g.beginPath()
  if(g.roundRect)g.roundRect(x,y(n.m)-4,w,8,4);else g.rect(x,y(n.m)-4,w,8)
  g.fill()
 }
 g.fillStyle='#f2f4ff';g.fillRect((t-x0)*px-1,0,2,lane)
}
let keysCv=null
function strKeysDraw(){
 const box=ui.partKeys;if(!box)return
 if(!keysCv){keysCv=document.createElement('canvas');box.replaceChildren(keysCv)}
 const g=keysCv.getContext('2d'),dpr=devicePixelRatio||1
 const W=box.clientWidth,H=box.clientHeight||60
 if(!W)return
 if(keysCv.width!==(W*dpr|0)||keysCv.height!==(H*dpr|0)){keysCv.width=W*dpr;keysCv.height=H*dpr}
 g.setTransform(dpr,0,0,dpr,0,0)
 g.clearRect(0,0,W,H)
 const ns=strNotesArr.length?strNotesArr:[{m:60,t:-1,e:-1}]
 let lo=Math.max(21,Math.min(...ns.map(n=>n.m))-2),hi=Math.min(108,Math.max(...ns.map(n=>n.m))+2)
 lo-=lo%12;hi+=(12-hi%12)%12
 const on=m=>ns.some(n=>n.t<=t&&t<n.e&&n.m===m)
 const whites=[];for(let m=lo;m<=hi;m++)if(![1,3,6,8,10].includes(m%12))whites.push(m)
 const ww=W/whites.length
 whites.forEach((m,i)=>{
  const hit=on(m)
  g.fillStyle=hit?(m<60?STR.ink:STR.gold):'#182532'
  g.fillRect(i*ww+1,2,ww-2,H-4)
  if(hit){g.fillStyle=m<60?'rgba(127,230,208,.25)':'rgba(255,211,117,.25)';g.fillRect(i*ww+1,2,ww-2,H-4)}
 })
 for(let m=lo;m<=hi;m++)if([1,3,6,8,10].includes(m%12)){
  const wi=whites.filter(w=>w<m).length
  const hit=on(m)
  g.fillStyle=hit?(m<60?'#2aa18c':'#c99b3f'):'#0a121b'
  g.fillRect(wi*ww-ww*.3,2,ww*.6,H*.6)
 }
}
function strTick(){
 if(!strOpen||!ensemble)return
 strCaption()
 strKeysDraw()
 if(strRoll)strRollDraw()
}
function loopPart(){
 const tips=strTips()
 const tip=tips.find(x=>t>=x.t&&t<x.e)||tips[0]
 if(!tip){ui.status.textContent='当前声部没有听辨段落';return}
 A=tip.t;B=tip.e
 ui.a.textContent='A '+A.toFixed(2);ui.b.textContent='B '+B.toFixed(2)
 jump(A);if(!playing)ui.play.click()
}
if(typeof ui!=='undefined'&&ui.tabPiano){
 ui.tabPiano.onclick=()=>strShow('piano')
 ui.tabStrings.onclick=()=>strShow('strings')
 if(ui.tabGuitar)ui.tabGuitar.onclick=()=>strShow('guitar')
 if(ui.partSwitch)ui.partSwitch.onclick=()=>{
  strRoll=!strRoll
  ui.stringsStaff.hidden=strRoll||strKind==='guitar'
  ui.partRoll.style.display=strRoll?'block':'none'
  ui.partSwitch.textContent=strRoll?'看五线谱':'看下落谱'
 }
 if(ui.nextPart)ui.nextPart.onclick=()=>{const n=strNotesArr.find(x=>x.t>t+.02);if(n)jump(n.t)}
 if(ui.rawGuitar)ui.rawGuitar.onclick=()=>{if(strKind==='guitar'&&strGuitarSrc!=='raw')strShow('guitar','raw')}
 if(ui.arrangeGuitar)ui.arrangeGuitar.onclick=()=>{if(strKind==='guitar'&&strGuitarSrc!=='arrange')strShow('guitar','arrange')}
 if(ui.partRoll)ui.partRoll.onclick=e=>{
  const r=ui.partRoll.getBoundingClientRect(),span=9,x0=t-span*.62
  const at=x0+(e.clientX-r.left)/r.width*span
  jump(Math.max(frames[0]?.at??0,Math.min(dur(),at)))
 }
 ui.stringsPanel.onclick=strClick
}
window.__fretStrings=()=>({open:strOpen,kind:strKind,loaded:!!strPack||!!strNotesArr.length,page:strPage.slice(),notes:strPack?.note_count??null,active:strPack?.bars?.reduce((n,b)=>n+(b.active?.length||0),0)??null,guitar:strPack?.guitar??null,tip:ui.stringsStaff?.querySelector('#strTip')?.textContent||''})
