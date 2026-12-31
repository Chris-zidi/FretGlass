// Song-independent teaching layer. TAB uses strings 1→6, grip dictionaries use 6→1.
function decodeGrip(shape,tuning,capo){
 const read=field=>Array.isArray(field)?field:[...field]
 const frets=read(shape.frets),fingers=read(shape.fingers)
 if(frets.length!==tuning.length||fingers.length!==tuning.length)throw Error('手型长度不符 '+shape.name)
 const notes=[]
 for(const [i,value] of frets.entries()){
  if(value==='x')continue
  const s=tuning.length-i,f=Number(value),finger=Number(fingers[i])
  if(!Number.isInteger(f)||f<0||!Number.isInteger(finger)||finger<0||finger>4||(!f)!==(!finger))
   throw Error('品位与指法不符 '+shape.name)
  notes.push({s,f,finger,m:tuning[s-1]+capo+f})
 }
 return notes
}

// A barre must keep its whole footprint. Same pitch or fret alone is not enough.
function heldFingers(from,to){
 if(!to)return []
 const points=(shape,finger)=>shape.notes.filter(n=>n.finger===finger)
 const held=[]
 for(let finger=1;finger<=4;finger++){
  const a=points(from,finger),b=points(to,finger)
  if(a.length&&a.length===b.length&&a.every((n,i)=>n.s===b[i].s&&n.f===b[i].f))
   held.push({finger,f:a[0].f,strings:a.map(n=>n.s)})
 }
 return held
}

function byAttack(notes){
 const groups=[]
 for(const n of notes){
  if(groups.at(-1)?.t!==n.t)groups.push({t:n.t,e:n.e,notes:[]})
  const group=groups.at(-1)
  group.notes.push(n)
  group.e=Math.max(group.e,n.e)
 }
 return groups
}

// Preserve the sounding octave, not just the pitch class. Search the whole stroke
// so an early choice cannot steal the only playable string from a later note.
function projectStroke(stroke,shape,tuning,capo,maxFret){
 const options=stroke.notes.map(n=>tuning.flatMap((open,i)=>{
  const s=i+1,f=n.m-capo-open
  if(f<0||f>maxFret)return []
  const home=shape.notes.find(p=>p.s===s&&p.f===f)
  return [{...n,s,f,finger:home?.finger,outside:!home}]
 }))
 let best,score=Infinity
 function visit(picked,cost){
  if(cost>=score)return
  if(picked.length===options.length){
   const pressed=picked.map(n=>n.f).filter(Boolean)
   const span=pressed.length?Math.max(...pressed)-Math.min(...pressed):0
   cost+=Math.max(0,span-3)*50
   if(cost<score){score=cost;best=picked}
   return
  }
  for(const n of options[picked.length]){
   if(picked.some(p=>n.s===p.s))continue
   visit([...picked,n],cost+(n.outside?15:0)+n.f+Math.abs(n.s-stroke.notes[picked.length].s))
  }
 }
 visit([],0)
 if(!best)throw Error('无法按当前变调夹等音换弦，检查 '+stroke.t+' 秒')
 return best
}

function makePractice(song,track,{capo=0,grips,maxFret=12,beats=()=>[0]}){
 const {bars,duration}=song,{tuning,notes}=track
 const changes=bars.flatMap(bar=>bar.chords.map((chord,i)=>{
  const shape=grips[chord]
  if(!shape)throw Error('第 '+bar.bar+' 小节缺少手型 '+chord)
  return {...shape,chord,bar:bar.bar,at:bar.chordTimes[i],notes:decodeGrip(shape,tuning,capo)}
 }))
 for(const [i,shape] of changes.entries()){
  shape.end=changes[i+1]?.at??duration
  shape.hold=heldFingers(shape,changes[i+1])
 }
 const at=t=>changes.findLast(c=>c.at<=t+.0011)??changes[0]
 const source=byAttack(notes)
 const tracks={original:source,full:[],3:[],2:[],actual:[]}
 for(const stroke of source){
  const shape=at(stroke.t)
  const projected=projectStroke(stroke,shape,tuning,capo,maxFret)
  tracks.actual.push({...stroke,notes:projected})
 }
 for(const [i,bar] of bars.entries()){
  const end=bars[i+1]?.at??duration
  const times=[...new Set([...bar.chordTimes,...beats(bar).map(k=>bar.pulse[k])])].sort((a,b)=>a-b)
  const hits=source.filter(g=>g.t>=bar.at-.0011&&g.t<end-.0011)
  for(const [k,t] of times.entries()){
   const e=Math.min(t+.38,times[k+1]??end)
   const notes=at(t).notes.map(n=>({...n,t,e}))
   tracks.full.push({t,e,notes,optional:!hits.length})
  }
  // For reduced-string drills use the transcribed rhythm. In silent bars
  // offer the written accompaniment separately, never fabricate source hits.
  const strokes=hits.length?hits:times.map(t=>({t,e:t+.32}))
  for(const {t,e} of strokes){
   const shape=at(t),until=Math.min(e,shape.end)
   for(const count of [3,2]){
    const notes=shape.notes.slice(-count).map(n=>({...n,t,e:until}))
    tracks[count].push({t,e:until,notes,optional:!hits.length})
   }
  }
 }
 return {changes,at,tracks,capo}
}
module.exports={makePractice,heldFingers,decodeGrip,byAttack}
