// Each row maps picked frets to a playable *temporary* left-hand shape,
// both written 6→1, relative to the capo. Never synthesize the unpicked points.
const luftShapes=require('./luft_excursion_shapes.json')
const strings=[6,5,4,3,2,1]
const same=(a,b)=>a.s===b.s&&a.f===b.f&&a.finger===b.finger
const fretsOf=notes=>strings.map(s=>notes.find(n=>n.s===s)?.f??'x').join('')

function decode(row,label){
 const [frets,fingers,under]=row.split(' ')
 if(!/^[0-9x]{6}$/.test(frets)||!/^[0-4x]{6}$/.test(fingers))throw Error('Invalid row '+label)
 const points=[]
 for(const s of strings){
  const f=frets[6-s],finger=fingers[6-s]
  if('x0'.includes(f)?f!==finger:!/[1-4]/.test(finger))throw Error('Inconsistent finger '+label)
  if(f!=='x')points.push({s,f:+f,finger:+finger})
 }
 // Optional 3-1 means keep the finger on string 3 barring through string 1
 // under a higher note. That hidden contact is not a second sounding pitch.
 if(under){
  if(!/^[2-6]-[1-5]$/.test(under))throw Error('Invalid barre '+label)
  const [from,to]=under.split('-').map(Number)
  const p=points.find(n=>n.s===from)
  if(!p?.finger||to>=from)throw Error('Invalid barre '+label)
  for(let s=from-1;s>=to;s--){
   const next=points.find(n=>n.s===s)
   if(!next||next.f<=p.f)throw Error('Obstructed barre '+label)
  }
  p.barTo=to
 }
 const pressed=points.filter(n=>n.f).map(n=>n.f)
 if(Math.max(...pressed)-Math.min(...pressed)>3)throw Error('Excessive stretch '+label)
 for(let finger=1;finger<=4;finger++){
  const from=fingers.indexOf(finger),end=fingers.lastIndexOf(finger)
  for(let i=from+1;i<=end;i++){
   const ok=+fingers[i]===finger?frets[i]===frets[from]:+frets[i]>+frets[from]
   if(!ok)throw Error('Conflicting barre '+label)
  }
 }
 return points
}

// Measured by the endpoints, so lifting a finger on top of an existing
// barre (e.g. x24432 → x24232) doesn't instruct a new barre or a move.
function comparePoints(before,after){
 const held=new Set()
 for(let finger=1;finger<=4;finger++){
  const from=before.filter(n=>n.finger===finger),to=after.filter(n=>n.finger===finger)
  const tip=ns=>ns[0].barTo??ns.at(-1).s
  if(from.length&&to.length&&same(from[0],to[0])&&tip(from)===tip(to))held.add(finger)
 }
 const hold=before.filter(n=>held.has(n.finger)&&after.some(m=>same(n,m)))
 const release=before.filter(n=>n.finger&&!held.has(n.finger))
 const move=after.filter(n=>n.finger&&!held.has(n.finger))
 const span=[...before,...after].filter(n=>n.f).map(n=>n.f)
 const shift=hold.length===0&&Math.max(...span)-Math.min(...span)>3
 return {hold,release,move,shift}
}

function planExcursions(practice,templates=luftShapes){
 const plans=practice.tracks.actual.map(group=>{
  const shape=practice.at(group.t)
  const home=shape.notes.map(({s,f,finger})=>({s,f,finger}))
  let points=home
  if(group.notes.some(n=>n.outside)){
   const key=fretsOf(group.notes),row=templates[shape.name]?.[key]
   const label=shape.name+' '+key+' @ '+group.t
   if(!row)throw Error('Missing excursion shape '+label)
   points=decode(row,label)
   for(const n of group.notes){
    if(!points.some(p=>p.s===n.s&&p.f===n.f))throw Error('Missing played note '+label)
   }
  }
  return {points,home,...comparePoints(home,points)}
 })
 for(const [i,plan] of plans.entries()){
  plan.enter=comparePoints(plans[i-1]?.points??plan.home,plan.points)
  plan.exit=comparePoints(plan.points,plans[i+1]?.points??plan.home)
 }
 return plans
}
module.exports={planExcursions,comparePoints}
