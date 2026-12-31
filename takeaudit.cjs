// Read-only Git checkout check. No browser, packages or recordings required.
const assert=require('node:assert/strict')
const recipe=require('./recipes/satie.json')
const hands=require('./recipes/satie-hands.json')
const ids=recipe.takes.map(t=>t.id)
const charts=ids.map(id=>require('./takes/'+id+'.json'))

// Compare identities on the written grid. Never join performances by seconds.
const key=(bar,beat,m)=>[bar,beat,m].join('/')
const grids=charts.map((chart,i)=>{
 const grid=new Map()
 assert.equal(chart.recording,ids[i])
 assert.equal(chart.bars.length,78)
 assert.equal(new Set(chart.notes.map(n=>n.t)).size,188)
 for(const n of chart.notes){
  const beat=chart.bars[n.bar-1].pulse.indexOf(n.t)/2
  const pos=key(n.bar,beat,n.m)
  assert(beat>=0&&!grid.has(pos)&&n.t<n.touch&&n.touch<=n.e&&n.e<=chart.duration,ids[i]+' '+pos)
  grid.set(pos,n.h)
 }
 for(const {bar,beat,hand,midi} of hands){
  for(const m of midi)assert.equal(grid.get(key(bar,beat,m)),hand,ids[i]+' '+key(bar,beat,m))
 }
 const decisions=recipe.takes[i].reviewedKeys
 for(const {bar,beat,m,sec,decision,reason} of decisions){
  assert(reason&&['open','keep','omit'].includes(decision))
  assert(Math.abs(chart.bars[bar-1].pulse[beat*2]-sec)<.03,'check recording and beat')
  assert.equal(grid.has(key(bar,beat,m)),decision!=='omit')
 }
 assert.equal(chart.take.review,decisions.filter(r=>r.decision==='open').length)
 return grid
})
const [main,alternate]=grids
assert.equal(hands.length,29)
assert.equal(hands.flatMap(row=>row.midi).length,49)
assert.equal(main.size,455)
assert.equal(alternate.size,451)
assert.notDeepEqual(charts[0].starts,charts[1].starts)
for(const [bar,beat,old,m] of recipe.takes[0].variants){
 const k=key(bar,beat,m)
 const hand=main.get(k)
 assert(hand===0||hand===1)
 main.delete(k)
 main.set(key(bar,beat,old),hand)
}
for(const {bar,beat,m,decision} of recipe.takes[1].reviewedKeys){
 if(decision==='omit')assert(main.delete(key(bar,beat,m)))
}
assert.deepEqual(main,alternate,'unexpected differences outside reviewed keys')
console.log('Satie scores OK · 455/451 keys · 188 attacks each · 49 hand decisions · 9 reviewed keys. No playback or footage tested.')
