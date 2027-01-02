// Change performances at the equivalent score beat, including the second ending.
const takeById=id=>Object.hasOwn(performanceTakes,id)?performanceTakes[id]:null
const takeList=Object.values(performanceTakes)
for(const item of takeList){
 const {take,recording}=item
 recordingSources[recording]=[take.performer,take.url]
 if(recording!==take.group)continue
 const button=document.createElement('button')
 button.id=recording+'Song'
 button.textContent=take.label
 button.onclick=()=>openClassical(item)
 ui.luftSong.after(button)
}
function showTake(item){
 const info=item.take
 ui.takeEdition.hidden=ui.takeCredit.hidden=true
 if(!info)return
 const same=takeList.filter(d=>d.take.group===info.group)
 ui.takeEdition.replaceChildren(...same.map(d=>new Option(d.take.performer,d.recording)))
 ui.takeEdition.value=item.recording
 ui.takeEdition.hidden=same.length<2
 ui.liveCredit.hidden=!info.url
 ui.liveCredit.textContent='演奏来源 ↗'
 ui.classicCredit.hidden=!info.studyUrl
 if(info.studyUrl){ui.classicCredit.href=info.studyUrl;ui.classicCredit.textContent=info.studyLabel||'参考指法 ↗';ui.classicCredit.title=info.studyLabel?'对照用的钢琴改编谱，细节与录音有差异':'另一个版本的谱面与手型参考'}
 if(info.attribution){
  ui.takeCredit.hidden=false
  ui.takeCredit.textContent=info.attribution
 }
 const arrangement=info.layout?.mode==='band'?' · 乐队简编':info.layout?.reviewed?' · 分手简编 · '+info.layout.reviewed+' 组练习指引':info.layout?' · 双手练习编配'+(info.layout.omitted?' · 合并或省去 '+info.layout.omitted+' 音':''):''
 ui.status.textContent=info.performer+arrangement+' · '+item.bars.length+' 小节 · '+(info.hasHands?'视频手型参考，指法为建议':'指法为建议')+' · 和声与踏板估算'+(info.review?' · '+info.review+' 处待核':'')+(info.omitted?' · 按录音省去 '+info.omitted+' 个弱音':'')
}
function mapTakeTime(a,b,sec){
 if(sec<=0)return 0
 if(sec>=a.duration)return b.duration
 const j=Math.max(0,a.starts.findLastIndex(at=>at<=sec))
 const from=a.bars[j],to=b.bars[j]
 const k=from.pulse.findLastIndex(at=>at<=sec)
 if(k<0)return 0
 const endA=from.pulse[k+1]??a.starts[j+1]??a.duration
 const endB=to.pulse[k+1]??b.starts[j+1]??b.duration
 return to.pulse[k]+(endB-to.pulse[k])*(sec-from.pulse[k])/(endA-from.pulse[k])
}
ui.takeEdition.onchange=()=>{
 const before=classic(),after=takeById(ui.takeEdition.value)
 if(!before?.take||!after||before.take.group!==after.take.group)return
 const map=s=>mapTakeTime(before,after,s)
 const at=map(t),resume=playing,key=inC,side=heardHand,a=map(A),b=map(B),range=selectedBars
 const loop=chordLoop?{...chordLoop,at:map(chordLoop.at),stop:map(chordLoop.stop)}:null
 openClassical(after)
 if(key)switchKey(true)
 if(side!==null){setListening(side);routeHands()}
 chordLoop=loop&&loop.stop>loop.at?loop:null
 if(b>a){
  if(range){ui.barFrom.value=range[0];ui.barTo.value=range.at(-1)}
  A=a;B=b;selectedBars=range
  ui.a.textContent='A '+a.toFixed(2);ui.b.textContent='B '+b.toFixed(2)
  markRange()
 }
 jump(at)
 if(resume)play.click()
}
