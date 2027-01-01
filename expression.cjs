// Playback-only piano dynamics. Operate on setup()'s fresh note copies, after
// hand allocation, before solo filtering. No change to recording or timing.
const levels=require('./phrase-levels.json')
const clip=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const mixed=new Set(['kokorozuki','sloboogie','sweet-memories','manman-xihuan-ni',
 'kiroro-mirai-he','yuna-truth','blue-hour','first','seria-gate-new','hanamizuki-ac'])
const directed=new Set(['moonlight','chopin-full','chopin','chopin-var','seria-gate-new','kaiyu','satie','satie-clear'])
function gainOf(v=75){
 // Keep soft to mezzo-forte unchanged. Smoothly compress, never flatten,
 // the bright end of the sampled bank. The maximum stays below 1.35.
 v=clip(v,1,127)
 return v<=68?v/68:1+.35*(1-Math.exp(-(v-68)/23.8))
}
function contour(id,t){
 const curve=levels[id]
 if(!curve)return 0
 const x=clip(2*t-.5,0,curve.length-1),k=Math.floor(x)
 return (curve[k]+(x-k)*((curve[k+1]??curve[k])-curve[k]))/90
}
function roleOf(n,g,i,groups){
 if(n.layer==='melody'||n.layer==='bass'||n.layer==='arp')return n.layer
 if(g.length===1)return 'line'
 if(n===g[0]&&(!n.h||g.at(-1).m-n.m>=10))return 'bass'
 // A sustained or moving inner voice can win over a short high doubling.
 const vote=k=>{
  let score=(k===g.at(-1)?1:0)+.45*k.h+Math.min(.8,k.e-k.t)
  for(const near of [groups[i-1],groups[i+1]]){
   if(!near||Math.abs(near[0].t-k.t)>1.3)continue
   const distance=Math.min(...near.filter(a=>a.h===k.h).map(a=>Math.abs(k.m-a.m)))
   if(distance>0&&distance<=4)score+=.65
  }
  return score+clip(((k.vel??68)-68)/30,-.65,.65)
 }
 const candidates=g.filter(k=>k!==g[0]||k.h)
 const main=candidates.reduce((best,k)=>vote(k)>vote(best)?k:best)
 return n===main?'line':'inner'
}
function shapePiano(notes,id){
 if(!notes.length)return
 const byTime=new Map()
 for(const n of notes){
  if(n.sourceVel!=null)n.vel=n.sourceVel
  if(!Number.isFinite(n.vel))n.vel=68
  n.sourceVel=n.vel
  const t=Math.round(n.t*1000)
  if(!byTime.has(t))byTime.set(t,[])
  byTime.get(t).push(n)
 }
 const groups=[...byTime.values()].sort((a,b)=>a[0].t-b[0].t)
 const vs=notes.map(n=>n.vel).sort((a,b)=>a-b)
 const q=p=>vs[Math.floor((vs.length-1)*p)]
 const middle=q(.5),spread=q(.9)-q(.1)
 const fixed=id==='departures'||id==='import'&&notes.some(n=>n.writtenVelocity)
 const careful=directed.has(id)
 const amount=careful ? .28 : mixed.has(id) ? .85 : .65
 const target=clip(middle,54,70)
 const scale=clip(31/Math.max(1,spread),.77,1.45)
 for(const [i,g] of groups.entries()){
  g.sort((a,b)=>a.m-b.m)
  const t=g[0].t,prev=groups[i-1],first=!prev||prev[0].bar!==g[0].bar
  const arc=contour(id,t)*(mixed.has(id)?5:9)
  const crowded=Math.max(0,Math.log2(g.length/2))
  // Compute all roles before changing the first velocity in the chord.
  const roles=g.map(n=>roleOf(n,g,i,groups))
  g.forEach((n,k)=>{
   if(fixed){n.expression=id==='departures'?'已校力度':'导入力度';return}
   const role=roles[k],base=n.sourceVel
   const strength=target+(base-middle)*scale
   const weight=role==='line'||role==='melody'?2:role==='bass'?-3:role==='arp'?-6:-10
   const pulse=first?2:Math.min(0,(t-prev[0].t-.24)*10)
   const adjust=arc+pulse+weight-crowded*4
   const v=base+amount*(strength-base+adjust)
   n.vel=clip(Math.round(v),Math.min(28,base),116)
   n.expression='练习建议'
  })
 }
}
module.exports={shapePiano,gainOf,contour}
