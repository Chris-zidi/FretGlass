const eqLow=document.getElementById('eqLow'),eqHigh=document.getElementById('eqHigh')
const eqToggle=document.getElementById('eqToggle')
let eqName='',eqState
const hz=v=>Math.round(20*1000**(v/1000))
function connectEq(a){
 let last=a.bus
 a.filters=['highpass','highpass','lowpass','lowpass'].map((type,i)=>{
  const filter=ctx.createBiquadFilter()
  filter.type=type
  filter.Q.value=i%2?2.32:-5.33
  last.connect(filter)
  last=filter
  return filter
 })
 last.connect(levelNode)
 applyEq(true)
}
function applyEq(immediate=false){
 const {low,high,on}=eqState
 eqLow.value=low;eqHigh.value=high
 document.getElementById('lowHz').textContent=low?hz(low)+' Hz':'关闭'
 document.getElementById('highHz').textContent=high<1000?hz(high)+' Hz':'关闭'
 eqToggle.textContent=on?'旁通 EQ':'启用 EQ'
 eqLow.disabled=eqHigh.disabled=!on
 backing.filters?.forEach((filter,i)=>{
  const v=i<2?(on&&low?hz(low):0):(on&&high<1000?hz(high):ctx.sampleRate/2)
  const param=filter.frequency
  param.cancelScheduledValues(ctx.currentTime)
  if(immediate)param.setValueAtTime(v,ctx.currentTime)
  else param.setTargetAtTime(v,ctx.currentTime,.012)
 })
}
function selectEq(name){
 eqName='fretglass-eq-'+name
 document.getElementById('eqTitle').textContent=name+' EQ'
 eqState=JSON.parse(localStorage.getItem(eqName)||'null')||{low:0,high:1000,on:true}
 applyEq(true)
}
function saveEq(){applyEq();localStorage.setItem(eqName,JSON.stringify(eqState))}
eqLow.oninput=()=>{eqState.low=Math.min(+eqLow.value,eqState.high-15);saveEq()}
eqHigh.oninput=()=>{eqState.high=Math.max(+eqHigh.value,eqState.low+15);saveEq()}
eqToggle.onclick=()=>{eqState.on=!eqState.on;saveEq()}
document.getElementById('eqReset').onclick=()=>{eqState={low:0,high:1000,on:true};saveEq()}
