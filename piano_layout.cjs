// Make a *derived* two-hand arrangement, never edit the audio hypotheses.
// Positions are white key widths. The octave and movement costs are conservative
// practice settings, not a claim about the hands in an unfilmed recording.
const pos=m=>7*Math.floor(m/12)+[0,.5,1,1.5,2,3,3.5,4,4.5,5,5.5,6][m%12]
function groupsOf(notes){
 const groups=new Map()
 for(const n of notes){
  if(!groups.has(n.t))groups.set(n.t,[])
  groups.get(n.t).push(n)
 }
 return [...groups.values()].sort((a,b)=>a[0].t-b[0].t)
}
function playable(keys){
 if(!keys.length)return true
 if(keys.length>5||keys.at(-1).m-keys[0].m>12)return false
 // Avoid splitting two adjacent fingers five or six white keys apart.
 if(keys.length===5)return keys.slice(1).every((n,i)=>pos(n.m)-pos(keys[i].m)<=2.5)
 if(keys.length===4)return keys.slice(1).every((n,i)=>pos(n.m)-pos(keys[i].m)<=4)
 return true
}
function choices(group){
 const notes=[...new Map([...group].sort((a,b)=>a.vel-b.vel).map(n=>[n.m,n])).values()].sort((a,b)=>a.m-b.m)
 const candidates=[]
 const add=(left,right)=>{
  const pair=[left,right]
  let cost=0
  for(const [h,keys] of pair.entries()){
   for(const n of keys)if(n.h!==h)cost+=2.45
   if(keys.length)cost+=Math.max(0,keys.at(-1).m-keys[0].m-9)*.23
  }
  const keep=left.concat(right)
  for(const n of notes)if(!keep.includes(n))cost+=15+(n.vel??60)/10+(n===notes[0]||n===notes.at(-1)?18:0)
  candidates.push({pair,cost})
 }
 for(let i=0;i<=notes.length;i++){
  const a=notes.slice(0,i),b=notes.slice(i)
  if(playable(a)&&playable(b))add(a,b)
 }
 if(!candidates.length){
  // Preserve the bass and melody. Favour louder inner voices of different
  // pitch classes, only if both hands cannot fit the original simultaneous hit.
  function compact(keys,anchor){
   const selected=[anchor]
   for(const n of keys.filter(n=>n!==anchor).sort((a,b)=>b.vel-a.vel)){
    if(selected.length>=(notes.length>8?3:4))break
    if(selected.some(x=>Math.abs(x.m-n.m)===1||x.m%12===n.m%12))continue
    const test=[...selected,n].sort((a,b)=>a.m-b.m)
    if(playable(test))selected.splice(0,selected.length,...test)
   }
   return selected
  }
  for(let i=1;i<notes.length;i++)
   add(compact(notes.slice(0,i),notes[0]),compact(notes.slice(i),notes.at(-1)))
 }
 // Keep alternatives for a player who cannot jump into/out of this hit.
 // A single dropped inner voice is preferable to teleporting an entire hand.
 if(notes.length>1){
  for(const h of [0,1]){
   for(const k of [notes[0],notes.at(-1)])add(h?[]:[k],h?[k]:[])
  }
  if(notes.length>3){
   // Keep a bass and a reachable melody shell rather than a thick tutti.
   for(const tail of [1,2,3]){
    const a=notes.slice(0,1),b=notes.slice(-tail)
    if(playable(b))add(a,b)
    if(playable(notes.slice(0,tail)))add(notes.slice(0,tail),notes.slice(-1))
   }
  }
  for(let i=0;i<notes.length;i++){
   const thin=notes.filter(n=>n!==notes[i])
   for(let j=0;j<=thin.length;j++){
    const a=thin.slice(0,j),b=thin.slice(j)
    if(playable(a)&&playable(b))add(a,b)
   }
  }
 }
 return candidates
}
function extend(prev,candidate,at){
 const hand=prev.hand.slice()
 let cost=prev.cost+candidate.cost
 for(const [h,list] of candidate.pair.entries()){
  if(!list.length)continue
  const last=hand[h],lo=pos(list[0].m),hi=pos(list.at(-1).m)
  const center=(lo+hi)/2
  const slack=Math.max(0,1.85-.32*(hi-lo))
  const x=last?Math.min(center+slack,Math.max(center-slack,last.x)):center
  if(last){
   const dt=Math.max(.04,at-last.at),dx=Math.abs(x-last.x)
   cost+=Math.min(8,dx*.38/(dt+.23))+4*Math.max(0,dx-19*dt)**2
  }
  const other=hand[1-h]
  if(other&&at-other.at<.28&&!(h===0&&candidate.pair[1].length)){
   const gap=h?lo-other.hi:other.lo-hi
   if(gap<=0)cost+=6+Math.min(9,-gap)
   const space=h?x-other.x:other.x-x
   cost+=Math.max(0,3.8-space)*.65
  }
  hand[h]={x,lo,hi,at}
 }
 return {prev,candidate,hand,cost}
}
function pinned(group,edit){
 const keys=[...edit.left,...edit.right]
 if(!keys.length){
  // Auditioned as no new attack: omit the whole group from the practice
  // arrangement only. Requires the explicit omit flag from the builder.
  if(edit.omit!==true||!edit.reason?.trim())throw Error('Invalid practice keys at '+edit.t)
  return [{pair:[[],[]],cost:0}]
 }
 if(keys.length>new Set(group.map(n=>n.m)).size)throw Error('Extra practice keys at '+edit.t)
 if(!edit.reason?.trim()||keys.some((m,i)=>!Number.isInteger(m)||m<21||m>108||(i&&m<=keys[i-1])))
  throw Error('Invalid practice keys at '+edit.t)
 const base=group.reduce((a,b)=>a.e<=b.e?a:b)
 const pair=[edit.left,edit.right].map(list=>list.map(m=>{
  const source=group.find(n=>n.m===m)
  if(source){
   // In explicitly marked bass/chord alternation, all voices release as
   // one gesture. The original pedal and other legato phrases are untouched.
   if(edit.liftTogether&&source.e>base.e)
    return {...source,e:base.e,beats:base.beats,touch:Math.min(source.touch,base.touch)}
   return source
  }
  if(!edit.proof?.some(p=>p.m===m&&Number.isFinite(p.at)&&Math.abs(p.at-edit.t)<=.070001&&p.heard?.trim()))
   throw Error('Missing evidence for '+m+' at '+edit.t)
  // Auditioned pitches absent from the candidate list use the shortest
  // attack here, never an unrelated sustained tail.
  return {...base,m,h:null,vel:Math.min(...group.map(n=>n.vel))}
 }))
 if(!pair.every(playable))throw Error('Unplayable practice edit at '+edit.t)
 return [{pair,cost:0}]
}
function plan(notes,practice=[]){
 const pins=new Map(practice.map(p=>[p.t,p]))
 if(pins.size!==practice.length)throw Error('Duplicate practice onset')
 const groups=groupsOf(notes)
 let beam=[{cost:0,hand:[null,null]}]
 for(const group of groups){
  const next=new Map(),at=group[0].t
  const options=pins.has(at)?pinned(group,pins.get(at)):choices(group)
  pins.delete(at)
  for(const cand of options)for(const state of beam){
   const choice=extend(state,cand,group[0].t)
   const key=choice.hand.map(h=>h?Math.round(h.x*2)+'@'+h.at:'-').join('/')
   if(!next.has(key)||next.get(key).cost>choice.cost)next.set(key,choice)
  }
  beam=[...next.values()].sort((a,b)=>a.cost-b.cost).slice(0,16)
 }
 if(pins.size)throw Error('Missing practice onset '+[...pins.keys()][0])
 const rows=[]
 for(let state=beam[0];state?.candidate;state=state.prev)rows.push(state.candidate.pair)
 return rows.reverse()
}
function arrange(chart){
 if(chart.take?.layout||chart.take?.hasHands||['satie','kaiyu'].includes(chart.take?.group))return chart
 const rows=plan(chart.notes,chart.practice),notes=[],last=[null,null]
 let moved=0,restored=0
 for(const pair of rows)for(const [h,list] of pair.entries()){
  if(!list.length)continue
  const current=list.map(n=>{
   if(n.h===null)restored++
   else moved+=Number(n.h!==h)
   return {...n,h}
  })
  const t=list[0].t
  for(const side of [0,1]){
   const prev=last[side]
   if(!prev||prev[0].t>=t)continue
   // Release the old voicing before a leap or an opposite-hand takeover.
   const overlap=h?prev.at(-1).m>=list[0].m:prev[0].m<=list.at(-1).m
   if(h!==side&&!overlap)continue
   const dist=Math.abs(pos(prev[0].m)+pos(prev.at(-1).m)-pos(list[0].m)-pos(list.at(-1).m))/2
   const gap=Math.min(.38,(t-prev[0].t)*.65,.024+.027*dist)
   for(const n of prev){
    if(n.e>t){
     n.beats=Math.max(.125,Math.round(n.beats*(t-n.t)/(n.e-n.t)*8)/8)
     n.e=t
    }
    n.touch=Math.min(n.touch??n.e,n.e,+(t-gap).toFixed(3))
   }
  }
  last[h]=current
  notes.push(...current)
 }
 return {...chart,notes,take:{...chart.take,layout:{raw:chart.notes.length,moved,omitted:chart.notes.length+restored-notes.length,...(chart.practice?{restored,reviewed:chart.practice.length}:{})}}}
}
module.exports={arrange,groupsOf,pos,playable}
