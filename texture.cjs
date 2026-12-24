// Uses physical attacks only. A sustained pedal must not count as a second attack.
function inspectTexture(notes){
 const bars=new Map()
 for(const n of [...notes].sort((a,b)=>a.t-b.t)){
  if(!bars.has(n.bar))bars.set(n.bar,[])
  const row=bars.get(n.bar)
  if(!row.length||n.t-row.at(-1).t>.038)row.push({t:n.t,keys:[[],[]]})
  row.at(-1).keys[n.h].push(n.m)
 }
 function hand(row,h){
  const hits=row.filter(x=>x.keys[h].length)
  const line=hits.filter(x=>x.keys[h].length===1).map(x=>x.keys[h][0])
  const freq=new Map()
  for(const m of line)freq.set(m,(freq.get(m)||0)+1)
  const anchor=[...freq.keys()].sort((a,b)=>freq.get(b)-freq.get(a))[0]
  const leaps=line.slice(1).filter((m,j)=>Math.abs(m-line[j])>=3).length
  const returns=line.slice(2).filter((m,j)=>m===line[j]&&m!==line[j+1]).length
  const split=line.length>=4&&line.length>=hits.length*.65&&freq.size>=3&&leaps>=2
  const pcs=new Set(line.map(n=>n%12))
  const chord=[...pcs].some(r=>[3,4].some(d=>pcs.has((r+d)%12)&&pcs.has((r+7)%12)))
  return {count:hits.length,line,anchor,returns,split,broken:split&&chord,octaves:hits.filter(x=>x.keys[h].some(m=>x.keys[h].includes(m+12))).length}
 }
 const rows=[]
 for(const [bar,row] of bars){
  const l=hand(row,0),r=hand(row,1)
  const seq=row.map(x=>x.keys[0].length?(x.keys[1].length?'B':'L'):'R').join('')
  const turns=(seq.match(/(?:LR){2,}|(?:RL){2,}/g)||[]).some(s=>s.length>=6)
  const sparse=l.count<=2&&r.count>=5&&r.line.length>=4
  const prev=rows.at(-1)
  const relay=sparse&&prev&&prev.left>=3&&bar===prev.bar+1
  let kind=''
  if(turns)kind='双手交替'
  else if(sparse&&(r.returns||r.split))kind=r.returns?'右手回到固定音':'右手分解候选'
  else if(r.octaves>=2)kind='右手八度'
  else if(r.broken&&r.count>=l.count+2)kind='右手分解候选'
  else if(l.broken&&l.count>r.count)kind='左手分解候选'
  else if(l.returns>=2&&l.count>=5)kind='左手往返'
  const lead=kind.startsWith('左')?l:r
  rows.push({bar,at:row[0].t,left:l.count,right:r.count,kind,relay:!!relay,anchor:lead.returns?lead.anchor:null,pattern:seq,first:lead.line.slice(0,6)})
 }
 const byBar=new Map(rows.map(r=>[r.bar,r]))
 return Array.from({length:rows.length?rows.at(-1).bar-rows[0].bar+1:0},(_,i)=>{
  const bar=rows[0].bar+i
  return byBar.get(bar)||{bar,kind:'',left:0,right:0,pattern:'',silent:true}
 })
}
module.exports=inspectTexture
